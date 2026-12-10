// @vitest-environment jsdom
/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'vitest'
import { cleanPage } from './article'
import { snapshotPage } from './pageImport'
import { parseDocument } from './text'

const DIR = join(process.cwd(), 'fixtures', 'sites')
const files = process.env.EVAL && existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.html')) : []

const OUTSIDE_ARTICLE = 'a, aside, nav, footer, button, [class*="byline" i], [class*="author" i], [class*="related" i], [class*="newsletter" i], [class*="promo" i]'
const sameImage = (a: string, b: string) => {
  const key = (u: string) => decodeURIComponent(new URL(u).pathname).replace(/[-_]?\d{2,4}x\d{2,4}(?=\.\w+$)/, '').split('/').pop()
  return key(a) === key(b)
}
const NOT_PHOTO = /logo|icon|avatar|headshot|sprite|pixel|badge|emoji|\.svg(\?|$)/i

function bodyContainer(doc: Document): Element {
  let best: Element = doc.body
  let bestScore = 0
  for (const el of doc.body.querySelectorAll('*')) {
    const score = [...el.children]
      .filter((c) => c.tagName === 'P')
      .reduce((n, p) => n + (p.textContent ?? '').trim().length, 0)
    if (score > bestScore) [best, bestScore] = [el, score]
  }
  return best
}

function articleRegion(doc: Document): Element {
  const body = bodyContainer(doc)
  const h1 = doc.querySelector('h1')
  let region: Element = body
  while (h1 && !region.contains(h1) && region.parentElement && region.parentElement !== doc.body) region = region.parentElement
  return h1 && region.contains(h1) ? region : body.closest('article, main') ?? body
}

function resolvedSrc(el: Element, base: string): string | null {
  const srcset = (el.getAttribute('srcset') ?? el.getAttribute('data-srcset') ?? '').split(',').map((c) => c.trim().split(/\s+/)[0]).filter(Boolean)
  const sources = el.tagName === 'VIDEO' ? [...el.querySelectorAll('source')].map((s) => s.getAttribute('src')) : []
  for (const c of [el.getAttribute('src'), el.getAttribute('data-src'), ...sources, srcset.at(-1)]) {
    if (!c || c.startsWith('data:')) continue
    try {
      return new URL(c, base).href
    } catch {
      continue
    }
  }
  return null
}

function articlePhotos(doc: Document, base: string): { src: string; path: string }[] {
  return [...articleRegion(doc).querySelectorAll('img, video')]
    .filter((el) => !el.closest(OUTSIDE_ARTICLE))
    .filter((el) => ['width', 'height'].every((a) => !(parseInt(el.getAttribute(a) ?? '', 10) < 100)))
    .map((el) => ({ el, src: resolvedSrc(el, base) }))
    .filter((x): x is { el: Element; src: string } => !!x.src && !NOT_PHOTO.test(`${x.src} ${x.el.getAttribute('alt') ?? ''} ${x.el.getAttribute('class') ?? ''}`))
    .map(({ el, src }) => {
      const path: string[] = []
      for (let e: Element | null = el.parentElement; e && path.length < 4; e = e.parentElement) path.push(`${e.tagName.toLowerCase()}.${(e.getAttribute('class') ?? '').split(/\s+/)[0]}`)
      return { src, path: path.join(' < ') }
    })
}

const host = (url: string) => new URL(url).pathname.split('/').pop()?.slice(0, 40)

describe.skipIf(files.length === 0)('image pickup across sites (EVAL=1)', () => {
  for (const file of files) {
    it(file, () => {
      const raw = readFileSync(join(DIR, file), 'utf8')
      const base = raw.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/)?.[1] ?? raw.match(/property="og:url"[^>]+content="([^"]+)"/)?.[1] ?? 'https://example.com/'
      const doc = new DOMParser().parseFromString(raw, 'text/html')
      const expected = articlePhotos(doc, base)
      const cleaned = cleanPage(snapshotPage(doc), base).text
      const blocks = parseDocument(cleaned).blocks
      const squash = (s: string) => s.replace(/\s+/g, ' ').trim()
      const flat = squash(cleaned)
      const prose = [...articleRegion(doc).querySelectorAll('p')].map((p) => squash(p.textContent ?? '')).filter((t) => t.length >= 150)
      const lostProse = prose.filter((t) => !flat.includes(t.slice(0, 60)))
      const kept = blocks.flatMap((b) => (b.kind === 'image' ? b.media.map((m) => m.src) : []))
      const words = blocks.reduce((n, b) => n + (b.kind === 'image' ? 0 : b.words.length), 0)
      const missing = expected.filter((e) => !kept.some((k) => sameImage(k, e.src)))
      const extra = kept.filter((src) => !expected.some((e) => sameImage(e.src, src)))
      const pageWords = (bodyContainer(doc).textContent ?? '').split(/\s+/).filter(Boolean).length
      console.log(
        `${file.padEnd(22)} words=${String(words).padStart(5)}/${String(pageWords).padEnd(5)} paragraphs=${prose.length - lostProse.length}/${prose.length} photos=${expected.length} kept=${expected.length - missing.length} extra=${extra.length}` +
          lostProse.map((t) => `\n    LOST TEXT ${t.slice(0, 70)}`).join('') +
          missing.map((m) => `\n    MISSING ${host(m.src)}  in ${m.path}`).join('') +
          extra.map((src) => `\n    EXTRA   ${src.slice(0, 110)}`).join(''),
      )
    })
  }
})
