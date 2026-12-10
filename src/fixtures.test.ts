// @vitest-environment jsdom
/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cleanPage } from './article'
import { snapshotPage } from './pageImport'
import { parseDocument } from './text'

const DIR = join(process.cwd(), 'fixtures')
const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => /\.(html?|txt)$/.test(f)) : []

describe.skipIf(files.length === 0)('local page snapshots', () => {
  for (const file of files) {
    it(`keeps the article's photos, grids and videos in ${file}, and nothing else`, () => {
      const doc = new DOMParser().parseFromString(readFileSync(join(DIR, file), 'utf8'), 'text/html')
      const srcsIn = (selector: string) =>
        [...doc.querySelectorAll(selector)]
          .filter((el) => !el.closest('aside, a'))
          .map((el) => el.getAttribute('src'))
          .filter((src): src is string => !!src && /^https?:/.test(src))
      const articleMedia = srcsIn('#fullBleedHeaderContent figure img, [name="articleBody"] img, [name="articleBody"] video source:first-child')
      const elsewhere = [...doc.querySelectorAll('img')]
        .map((el) => el.getAttribute('src') ?? '')
        .filter((src) => /^https?:/.test(src) && !articleMedia.includes(src))

      const promoHeadings = [...doc.querySelectorAll('[data-testid="recirculation"] :is(h2, h3)')].map((h) => h.textContent?.trim() ?? '')
      const cleaned = cleanPage(snapshotPage(doc), 'https://www.nytimes.com/').text
      const blocks = parseDocument(cleaned).blocks
      const kept = blocks.flatMap((b) => (b.kind === 'image' ? b.media.map((m) => m.src) : []))

      expect(articleMedia.length).toBeGreaterThan(0)
      expect(articleMedia.filter((src) => !kept.includes(src))).toEqual([])
      expect(kept.filter((src) => elsewhere.includes(src))).toEqual([])
      expect(promoHeadings.filter((h) => h && cleaned.includes(h))).toEqual([])
    })
  }
})
