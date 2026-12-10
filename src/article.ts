import { Readability } from '@mozilla/readability'

export type CleanResult = {
  text: string
  kept: number
  removed: number
}

const SKIP_TAGS = new Set([
  'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'img', 'picture', 'video', 'audio',
  'figure', 'figcaption', 'aside', 'nav', 'footer', 'button', 'form', 'input', 'select', 'textarea', 'dialog',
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
  /^\[[^\]]{1,40}\]$/,
]

const JUNK_ATTR = /(^|[\s_-])(ad|ads|advert\w*|promo\w*|newsletter|related|share|social|subscribe|paywall|caption|credit|byline-follow|sponsor\w*)($|[\s_-])/i

type Kind = 'heading' | 'paragraph' | 'quote' | 'item'
type Found = { kind: Kind; text: string }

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

function looksLikeJunkContainer(el: Element): boolean {
  const attrs = `${el.id} ${el.getAttribute('class') ?? ''} ${el.getAttribute('data-testid') ?? ''} ${el.getAttribute('role') ?? ''}`
  return JUNK_ATTR.test(attrs) || /complementary|banner|navigation/.test(el.getAttribute('role') ?? '')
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

function linkDensity(el: Element, text: string): number {
  const linked = [...el.querySelectorAll('a')].reduce((n, a) => n + clean(a.textContent ?? '').length, 0)
  return text.length ? linked / text.length : 0
}

function collect(root: Element): { found: Found[]; removed: number } {
  const found: Found[] = []
  let removed = 0

  const visit = (el: Element) => {
    const tag = el.tagName.toLowerCase()
    if (SKIP_TAGS.has(tag) || isHidden(el)) {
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
      if (!text) return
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

function dedupeAdjacent(found: Found[]): Found[] {
  return found.filter((f, i) => i === 0 || f.text !== found[i - 1].text)
}

function serialize(found: Found[]): string {
  const prefix: Record<Kind, string> = { heading: '# ', paragraph: '', quote: '> ', item: '- ' }
  return found.map((f) => prefix[f.kind] + f.text).join('\n\n')
}

function result(found: Found[], removed: number): CleanResult {
  return { text: serialize(found), kept: found.length, removed }
}

export function cleanSelection(html: string): CleanResult {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const { found, removed } = collect(doc.body)
  return result(dedupeAdjacent(found), removed)
}

export function cleanPage(html: string, url: string): CleanResult {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const base = doc.createElement('base')
  base.href = url
  doc.head.append(base)

  const fallback = cleanSelection(html)
  const headline = clean(doc.querySelector('h1')?.textContent ?? '')
  let article: ReturnType<Readability['parse']> = null
  try {
    article = new Readability(doc, { charThreshold: 200 }).parse()
  } catch {
    return fallback
  }
  if (!article?.content) return fallback

  const body = collect(new DOMParser().parseFromString(article.content, 'text/html').body)
  const found = dedupeAdjacent(body.found)
  const pageTitle = clean(article.title ?? '')
  const title = headline && pageTitle.includes(headline) ? headline : pageTitle || headline
  const summary = clean(article.excerpt ?? '')
  const has = (text: string) => found.some((f) => f.text === text)
  const header: Found[] = [
    ...(title && !has(title) ? [{ kind: 'heading' as const, text: title }] : []),
    ...(summary.split(' ').length >= 8 && !has(summary) && !found[0]?.text.startsWith(summary.slice(0, 40))
      ? [{ kind: 'paragraph' as const, text: summary }]
      : []),
  ]
  const removed = Math.max(0, fallback.kept - found.length) + fallback.removed
  return result([...header, ...found], removed)
}
