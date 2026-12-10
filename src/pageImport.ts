export const PAGE_HASH = '#page='

export type ImportedPage = { url: string; html: string }

const BOOKMARKLET_SOURCE = `(async (app) => {
  const live = [...document.querySelectorAll('img')];
  const copy = document.documentElement.cloneNode(true);
  [...copy.querySelectorAll('img')].forEach((img, i) => {
    const src = live[i] && (live[i].currentSrc || live[i].src);
    if (!src || src.startsWith('data:')) return;
    img.setAttribute('src', src);
    img.removeAttribute('srcset');
    img.removeAttribute('sizes');
  });
  copy.querySelectorAll('script,style,noscript,svg,iframe,link,template,canvas,video,audio,source').forEach((el) => el.remove());
  const json = JSON.stringify({ url: location.href, html: '<!doctype html>' + copy.outerHTML });
  const zipped = new Uint8Array(await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  let binary = '';
  for (let i = 0; i < zipped.length; i += 0x8000) binary += String.fromCharCode(...zipped.subarray(i, i + 0x8000));
  const encoded = btoa(binary).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  window.open(app + '/${PAGE_HASH}' + encoded, 'speed-reader');
})`

export function bookmarkletHref(appOrigin: string): string {
  return 'javascript:' + encodeURIComponent(`${BOOKMARKLET_SOURCE}(${JSON.stringify(appOrigin)})`)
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
