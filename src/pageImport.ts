export const PAGE_HASH = '#page='

export type ImportedPage = { url: string; html: string }

export function snapshotPage(page: Document): string {
  const live = [...page.querySelectorAll('img, video')] as (HTMLImageElement & HTMLVideoElement)[]
  const copy = page.documentElement.cloneNode(true) as HTMLElement
  const hasLayout = page.documentElement.getBoundingClientRect().width > 0
  ;[...copy.querySelectorAll('img, video')].forEach((el, i) => {
    const source = live[i]
    if (!source) return
    if (hasLayout) {
      const shown = source.getBoundingClientRect()
      if (source.getClientRects().length === 0) el.setAttribute('data-sr-hidden', '')
      else if (shown.width > 0 && shown.height > 0) {
        el.setAttribute('data-sr-w', String(Math.round(shown.width)))
        el.setAttribute('data-sr-h', String(Math.round(shown.height)))
      }
      if (source.naturalWidth) el.setAttribute('data-sr-nw', String(source.naturalWidth))
    }
    if (el.tagName === 'IMG') {
      const src = source.currentSrc || source.src
      if (!src || src.startsWith('data:')) return
      el.setAttribute('src', src)
      el.removeAttribute('srcset')
      el.removeAttribute('sizes')
    } else {
      const sources = [...source.querySelectorAll('source')].map((s) => (s as HTMLSourceElement).src)
      const src = [source.currentSrc, source.src, ...sources].find((s) => s && /^https?:/.test(s))
      if (src) el.setAttribute('src', src)
    }
  })
  copy.querySelectorAll('script,style,noscript,svg,iframe,link,template,canvas,audio,source').forEach((el) => el.remove())
  return '<!doctype html>' + copy.outerHTML
}

const SEND_SOURCE = `async (app, snapshot) => {
  const json = JSON.stringify({ url: location.href, html: snapshot(document) });
  const zipped = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let binary = '';
  for (let i = 0; i < zipped.length; i += 0x8000) binary += String.fromCharCode(...zipped.subarray(i, i + 0x8000));
  const encoded = btoa(binary).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  window.open(app + '/${PAGE_HASH}' + encoded, 'speed-reader');
}`

export function bookmarkletHref(appOrigin: string): string {
  return 'javascript:' + encodeURIComponent(`(${SEND_SOURCE})(${JSON.stringify(appOrigin)}, ${snapshotPage.toString()})`)
}

export async function decodePageHash(hash: string): Promise<ImportedPage | null> {
  if (!hash.startsWith(PAGE_HASH)) return null
  try {
    const base64 = hash.slice(PAGE_HASH.length).replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    const page = JSON.parse(await new Response(stream).text())
    if (typeof page?.url !== 'string' || typeof page?.html !== 'string') return null
    return { url: page.url, html: page.html }
  } catch {
    return null
  }
}
