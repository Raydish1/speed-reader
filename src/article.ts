import { Readability } from '@mozilla/readability'
import { imageLine } from './text'

export type CleanResult = {
  text: string
  kept: number
  removed: number
}

const SKIP_TAGS = new Set([
  'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'video', 'audio',
  'figcaption', 'aside', 'nav', 'footer', 'button', 'form', 'input', 'select', 'textarea', 'dialog',
])

const BLOCK_TAGS = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'pre', 'dd', 'dt'])
const CONTAINER_TAGS = new Set(['div', 'section', 'article', 'main', 'header', 'span', 'td'])

const JUNK_TEXT = [
  /^advertisement$/i,
  /^skip advertisement$/i,
  /^supported by$/i,
  /^credit\b/i,
  /^image$/i,
  /^share (full )?article/i,
  /^(gift|save|share) this (article|story)/i,
  /^listen to (this )?article/i,
  /^(continue|keep) reading/i,
  /^read (more|next|the full)/i,
  /^(sign up|subscribe|log ?in|create (a )?free account)\b/i,
  /^(see|view) more\b/i,
  /^(related|recommended|more from|most popular|trending)\b/i,
  /^follow (us|the new york times)\b/i,
  /^(newsletter|this article is part of)\b/i,
  /^\d+ comments?$/i,
  /^a version of this article appears in print/i,
  /^\[[^\]]{1,40}\]$/,
]

const JUNK_ATTR = /(^|[\s_-])(ad|ads|advert\w*|promo\w*|newsletter|related|share|social|subscribe|caption|credit|byline-follow|sponsor\w*|recirc\w*|outbrain|taboola|bottom-of-article)($|[\s_-])/i

type Kind = 'heading' | 'paragraph' | 'quote' | 'item'
type Found = { kind: Kind; text: string } | { kind: 'image'; srcs: string[]; text: string }

const NOT_A_PHOTO = /logo|icon|avatar|headshot|sprite|spacer|pixel|badge|emoji|placeholder|scorecardresearch|doubleclick|analytics|beacon/i
const URL_WIDTH = [/[?&](?:w|width)=(\d+)/i, /[,_/]w_(\d+)/i, /-(\d{2,4})x\d{2,4}\.\w+(?:\?|$)/]
const MIN_PHOTO = 100
const MIN_SHOWN = 120
const CREDIT_CLASS = /(^|\s)([\w-]*[-_])?credits?(\s|$)/i
const CAPTION_CONTROL = /^((hide|show|toggle) caption|enlarge this image|i)$/i
const FIGURE_CLASS = /caption|figure|image|photo|media/i
const MEDIA = 'img, video'

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

function kindOf(el: Element): Kind {
  const tag = el.tagName.toLowerCase()
  if (/^h[1-6]$/.test(tag)) return 'heading'
  if (tag === 'li' || tag === 'dd' || tag === 'dt') return 'item'
  if (tag === 'blockquote' || el.closest('blockquote')) return 'quote'
  return 'paragraph'
}

function isHidden(el: Element): boolean {
  return el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('hidden') || /display:\s*none/i.test(el.getAttribute('style') ?? '')
}

const PAGE_WRAPPERS = new Set(['html', 'body', 'main', 'article'])

const PROSE_PARAGRAPH = 150
const PROSE_PARAGRAPHS = 3

function holdsProse(el: Element): boolean {
  const isLong = (p: Element) => (p.textContent ?? '').trim().length >= PROSE_PARAGRAPH
  if (el.tagName.toLowerCase() === 'p') return isLong(el)
  let long = 0
  for (const p of el.querySelectorAll('p')) if (isLong(p) && ++long >= PROSE_PARAGRAPHS) return true
  return false
}

function looksLikeJunkContainer(el: Element): boolean {
  if (PAGE_WRAPPERS.has(el.tagName.toLowerCase())) return false
  const attrs = `${el.id} ${el.getAttribute('class') ?? ''} ${el.getAttribute('data-testid') ?? ''}`
  const flagged = JUNK_ATTR.test(attrs) || /complementary|banner|navigation|dialog|menu/.test(el.getAttribute('role') ?? '')
  return flagged && !holdsProse(el)
}

function hasBlockDescendant(el: Element): boolean {
  for (const tag of BLOCK_TAGS) if (el.querySelector(tag)) return true
  return false
}

function visibleText(el: Element): string {
  const copy = el.cloneNode(true) as Element
  for (const child of [...copy.querySelectorAll('*')]) {
    if (SKIP_TAGS.has(child.tagName.toLowerCase()) || isHidden(child)) child.remove()
  }
  return clean(copy.textContent ?? '')
}

function resolve(candidate: string | null | undefined, el: Element): string | null {
  if (!candidate || candidate.startsWith('data:')) return null
  try {
    const pageBase = el.ownerDocument.querySelector('base[href]')?.getAttribute('href') ?? undefined
    const url = new URL(candidate, pageBase)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

function imageSrc(img: Element): string | null {
  const srcset = (img.getAttribute('srcset') ?? img.getAttribute('data-srcset') ?? '')
    .split(',')
    .map((c) => c.trim().split(/\s+/))
    .filter(([u]) => u)
    .sort((a, b) => parseFloat(b[1] ?? '0') - parseFloat(a[1] ?? '0'))
  const candidates = [img.getAttribute('src'), img.getAttribute('data-src'), img.getAttribute('data-original'), srcset[0]?.[0]]
  for (const candidate of candidates) {
    const src = resolve(candidate, img)
    if (src) return src
  }
  return null
}

function videoSrc(video: Element): string | null {
  const candidates = [video.getAttribute('src'), ...[...video.querySelectorAll('source')].map((s) => s.getAttribute('src'))]
  for (const candidate of candidates) {
    const src = resolve(candidate, video)
    if (src) return src
  }
  return null
}

function mediaSrc(el: Element): string | null {
  if (looksLikeJunkContainer(el) || el.closest('[class*="byline"]')) return null
  const src = el.tagName.toLowerCase() === 'video' ? videoSrc(el) : imageSrc(el)
  return src && isPhoto(el, src) ? src : null
}

function urlWidth(src: string): number | null {
  for (const re of URL_WIDTH) {
    const m = src.match(re)
    if (m) return Number(m[1])
  }
  return null
}

function isPhoto(el: Element, src: string): boolean {
  const num = (attr: string) => parseInt(el.getAttribute(attr) ?? '', 10)
  const [shownW, shownH, natural] = [num('data-sr-w'), num('data-sr-h'), num('data-sr-nw')]
  if (el.hasAttribute('data-sr-hidden') || (shownW < MIN_SHOWN && shownH < MIN_SHOWN)) return false
  if (natural > 0 && natural < MIN_PHOTO) return false
  if (['width', 'height'].some((a) => num(a) > 0 && num(a) < MIN_PHOTO)) return false
  const hinted = urlWidth(src)
  if (hinted !== null && hinted < MIN_PHOTO) return false
  return !NOT_A_PHOTO.test(`${src} ${el.getAttribute('alt') ?? ''} ${el.getAttribute('class') ?? ''}`)
}

function captionText(el: Element | null): string {
  if (!el) return ''
  const copy = el.cloneNode(true) as Element
  for (const child of [...copy.querySelectorAll('*')]) {
    const own = clean(child.textContent ?? '')
    if (CREDIT_CLASS.test(child.getAttribute('class') ?? '') || /^credit\b/i.test(own) || CAPTION_CONTROL.test(own)) child.remove()
  }
  for (const media of [...copy.querySelectorAll(MEDIA)]) media.remove()
  return visibleText(copy).replace(/\s*\bCredit(\.{3}|…|:).*$/i, '').trim()
}

function figureLike(el: Element, tag: string): boolean {
  if (!el.querySelector(MEDIA)) return false
  if (tag === 'figure') return true
  if (!CONTAINER_TAGS.has(tag) || visibleText(el).split(' ').length >= 60) return false
  const hasOwnCaption = [...el.children].some((c) => c.tagName.toLowerCase() === 'figcaption')
  return hasOwnCaption || (FIGURE_CLASS.test(el.getAttribute('class') ?? '') && el.querySelectorAll(MEDIA).length === 1)
}

function linkDensity(el: Element, text: string): number {
  const linked = [...el.querySelectorAll('a')].reduce((n, a) => n + clean(a.textContent ?? '').length, 0)
  return text.length ? linked / text.length : 0
}

function collect(root: Element): { found: Found[]; removed: number } {
  const found: Found[] = []
  let removed = 0

  const visit = (el: Element) => {
    const tag = el.tagName.toLowerCase()
    if (isHidden(el)) {
      if (clean(el.textContent ?? '')) removed++
      return
    }
    const single = tag === 'img' || tag === 'video'
    if (single || figureLike(el, tag)) {
      const items = single ? [el] : [...el.querySelectorAll(MEDIA)]
      const srcs = [...new Set(items.map(mediaSrc).filter((s): s is string => s !== null))]
      if (srcs.length > 0) {
        found.push({ kind: 'image', srcs, text: single ? '' : captionText(el.querySelector('figcaption') ?? el) })
      } else {
        removed++
      }
      return
    }
    if (SKIP_TAGS.has(tag)) {
      if (clean(el.textContent ?? '')) removed++
      return
    }
    if (looksLikeJunkContainer(el)) {
      removed++
      return
    }
    const isBlock = BLOCK_TAGS.has(tag) || (CONTAINER_TAGS.has(tag) && !el.querySelector('div, section, article') && !hasBlockDescendant(el))
    if (isBlock && !(tag === 'li' && hasBlockDescendant(el)) && !(tag === 'blockquote' && hasBlockDescendant(el))) {
      const text = visibleText(el)
      if (!text) {
        for (const child of el.children) visit(child)
        return
      }
      const words = text.split(' ').length
      if (JUNK_TEXT.some((re) => re.test(text)) || (words < 15 && linkDensity(el, text) > 0.8 && kindOf(el) !== 'heading')) {
        removed++
        return
      }
      found.push({ kind: kindOf(el), text })
      return
    }
    for (const child of el.children) visit(child)
  }

  visit(root)
  return { found, removed }
}

const identity = (f: Found) => (f.kind === 'image' ? f.srcs.join(' ') : f.text)

function dedupeAdjacent(found: Found[]): Found[] {
  return found.filter((f, i) => i === 0 || identity(f) !== identity(found[i - 1]))
}

const SIZE_PARAM = /^(w|h|width|height|resize|quality|q|fit|crop|dpr|format|fm|auto)$/i

function imageKey(src: string): string {
  const url = new URL(src)
  for (const param of [...url.searchParams.keys()]) if (SIZE_PARAM.test(param)) url.searchParams.delete(param)
  return (url.host + decodeURIComponent(url.pathname) + url.search).replace(/[-_]\d{2,4}x\d{2,4}(?=\.\w+)/g, '').toLowerCase()
}

function dedupeMedia(found: Found[]): Found[] {
  const seen = new Set<string>()
  return found.flatMap((f): Found[] => {
    if (f.kind !== 'image') return [f]
    const srcs = f.srcs.filter((src) => {
      const key = imageKey(src)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    return srcs.length ? [{ ...f, srcs }] : []
  })
}

function serialize(found: Found[]): string {
  const prefix: Record<Kind, string> = { heading: '# ', paragraph: '', quote: '> ', item: '- ' }
  return found.map((f) => (f.kind === 'image' ? imageLine(f.srcs, f.text) : prefix[f.kind] + f.text)).join('\n\n')
}

function result(found: Found[], removed: number): CleanResult {
  const unique = dedupeMedia(found)
  return { text: serialize(unique), kept: unique.length, removed: removed + found.length - unique.length }
}

export function cleanSelection(html: string): CleanResult {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const { found, removed } = collect(doc.body)
  return result(dedupeAdjacent(found), removed)
}

function parsePage(html: string, url: string): Document {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const base = doc.createElement('base')
  base.href = url
  doc.head.append(base)
  return doc
}

const MEDIA_LOOKAHEAD = 8
const BEFORE_TEXT = Symbol('before the first paragraph')

function weaveMedia(text: Found[], direct: Found[]): Found[] {
  const keptText = new Set(text.map((f) => f.text))
  const isKeptText = (f: Found) => f.kind !== 'image' && keptText.has(f.text)
  const mediaAfter = new Map<string | typeof BEFORE_TEXT, Found[]>()
  let anchor: string | typeof BEFORE_TEXT = BEFORE_TEXT
  direct.forEach((f, i) => {
    if (f.kind !== 'image') {
      if (isKeptText(f)) anchor = f.text
      return
    }
    const insideArticle = direct.slice(i + 1, i + 1 + MEDIA_LOOKAHEAD).some(isKeptText)
    if (!insideArticle) return
    mediaAfter.set(anchor, [...(mediaAfter.get(anchor) ?? []), f])
  })
  const woven = text.flatMap((f) => {
    const media = mediaAfter.get(f.text) ?? []
    mediaAfter.delete(f.text)
    return [f, ...media]
  })
  return [...(mediaAfter.get(BEFORE_TEXT) ?? []), ...woven]
}

export function cleanPage(html: string, url: string): CleanResult {
  const direct = collect(parsePage(html, url).body)
  const directFound = dedupeAdjacent(direct.found)
  const fallback = result(directFound, direct.removed)

  const doc = parsePage(html, url)
  const headline = clean(doc.querySelector('h1')?.textContent ?? '')
  for (const el of [...doc.body.querySelectorAll('*')]) {
    if (SKIP_TAGS.has(el.tagName.toLowerCase()) || isHidden(el) || looksLikeJunkContainer(el)) el.remove()
  }
  let article: ReturnType<Readability['parse']> = null
  try {
    article = new Readability(doc, { charThreshold: 200 }).parse()
  } catch {
    return fallback
  }
  if (!article?.content) return fallback

  const body = collect(new DOMParser().parseFromString(article.content, 'text/html').body)
  const text = dedupeAdjacent(body.found.filter((f) => f.kind !== 'image'))
  const pageTitle = clean(article.title ?? '')
  const title = headline && pageTitle.includes(headline) ? headline : pageTitle || headline
  const summary = clean(article.excerpt ?? '')
  const has = (t: string) => text.some((f) => f.text === t)
  const header: Found[] = [
    ...(title && !has(title) ? [{ kind: 'heading' as const, text: title }] : []),
    ...(summary.split(' ').length >= 8 && !has(summary) && !text[0]?.text.startsWith(summary.slice(0, 40))
      ? [{ kind: 'paragraph' as const, text: summary }]
      : []),
  ]
  const found = weaveMedia([...header, ...text], directFound)
  const removed = Math.max(0, directFound.length - found.length) + direct.removed
  return result(found, removed)
}
