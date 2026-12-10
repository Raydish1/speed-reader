export type Pause = 'none' | 'comma' | 'sentence' | 'paragraph'

export type Token = {
  text: string
  pause: Pause
  word: number
  imagesAfter: number[]
}

export type BlockKind = 'heading' | 'paragraph' | 'quote' | 'item'

export type TextBlock = {
  kind: BlockKind
  words: string[]
  firstWord: number
}

export type Media = { type: 'image' | 'video'; src: string }

export type ImageBlock = {
  kind: 'image'
  media: Media[]
  caption: string
}

export type Block = TextBlock | ImageBlock

export type ReaderDocument = {
  blocks: Block[]
  tokens: Token[]
}

export type Pacing = Record<Exclude<Pause, 'none'>, number> & { imageMs: number }

export type PivotParts = {
  before: string
  pivot: string
  after: string
}

const ABBREVIATIONS = new Set(
  (
    'mr mrs ms dr prof sr jr rev hon gov pres gen col lt sgt capt cmdr adm etc vs approx dept est vol no fig ch pg pp ' +
    'ed eds trans ie eg cf viz al et jan feb mar apr jun jul aug sep sept oct nov dec oz lb lbs ft in yd mi kg km cm mm m ' +
    'inc corp ltd co ave st rd blvd apt tel fax'
  ).split(' '),
)

const UNSPLITTABLE = [
  /^https?:\/\//i,
  /^www\./i,
  /\.[a-z]{2,6}(\/|$)/i,
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/,
  /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/,
  /^\d{1,2}:\d{2}(:\d{2})?(am|pm)?$/i,
  /^\+?\d{1,3}[-.]?\d{3}[-.]?\d{3}[-.]?\d{4}$/,
  /^[#@]\w+$/,
]

const JOINERS = /([-–—/]+)/
const DASH_ONLY = /^[—–-]+$/
const ALNUM = /[a-zA-Z0-9]/

const isInitialism = (w: string) => /^[A-Za-z]{1,3}\.([A-Za-z]{1,3}\.)+$/.test(w.replace(/[,;:!?]$/, ''))

const isAbbreviation = (w: string) => {
  const m = w.match(/^["'([]?([a-zA-Z]+)\.$/)
  return m !== null && ABBREVIATIONS.has(m[1].toLowerCase())
}

const isDecimal = (w: string) => /^[$€£¥]?\d{1,3}(,\d{3})*\.\d+%?$/.test(w)

const isEllipsis = (w: string) => w.includes('…')

function endsSentence(word: string): boolean {
  if (!/[.!?]["')\]]?$/.test(word)) return false
  return !(isInitialism(word) || isAbbreviation(word) || isDecimal(word) || isEllipsis(word))
}

function pauseAfter(word: string): Pause {
  if (endsSentence(word) || /—["')\]]?$/.test(word)) return 'sentence'
  if (/[,;:]["')\]]?$/.test(word)) return 'comma'
  return 'none'
}

function splitJoined(word: string): string[] {
  if (UNSPLITTABLE.some((re) => re.test(word)) || isInitialism(word)) return [word]
  const lead = word.match(/^[^a-zA-Z0-9]*/)![0]
  const trail = word.slice(lead.length).match(/[^a-zA-Z0-9]*$/)![0]
  const core = word.slice(lead.length, word.length - trail.length)
  const pieces = core.split(JOINERS)
  const parts: string[] = []
  for (let i = 0; i < pieces.length; i += 2) {
    if (pieces[i]) parts.push(pieces[i] + (pieces[i + 1]?.includes('—') ? '—' : ''))
  }
  if (parts.length <= 1) return [word]
  parts[0] = lead + parts[0]
  parts[parts.length - 1] += trail
  return parts
}

function normalize(text: string): string {
  return text
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\.{3}/g, '…')
    .replace(/--+/g, '—')
}

const BLOCK_MARKERS: [RegExp, BlockKind][] = [
  [/^#{1,6}\s+/, 'heading'],
  [/^>\s*/, 'quote'],
  [/^[-•*]\s+/, 'item'],
]

const IMAGE_LINE = /^!\[([\s\S]*)\]\((https?:\/\/\S+(?:\s+https?:\/\/\S+)*)\)$/
const VIDEO_FILE = /\.(mp4|webm|mov|m4v)(\?|#|$)/i

export function mediaType(src: string): Media['type'] {
  return VIDEO_FILE.test(src) ? 'video' : 'image'
}

export function imageLine(srcs: string[], caption: string): string {
  return `![${caption}](${srcs.join(' ')})`
}

function splitBlocks(text: string): string[] {
  const trimmed = text.trim()
  const separator = /\n\s*\n/.test(trimmed) ? /\n\s*\n/ : /\n/
  return trimmed.split(separator).filter((b) => b.trim())
}

export function parseDocument(text: string): ReaderDocument {
  const blocks: Block[] = []
  const tokens: Token[] = []
  let wordCount = 0

  for (const source of splitBlocks(text)) {
    const image = source.trim().match(IMAGE_LINE)
    if (image) {
      const media = image[2].split(/\s+/).map((src) => ({ type: mediaType(src), src }))
      blocks.push({ kind: 'image', media, caption: image[1].trim() })
      tokens.at(-1)?.imagesAfter.push(blocks.length - 1)
      continue
    }
    const marker = BLOCK_MARKERS.find(([re]) => re.test(source.trimStart()))
    const body = marker ? source.trimStart().replace(marker[0], '') : source
    const words = body.split(/\s+/).filter(Boolean)
    if (words.length === 0) continue

    blocks.push({ kind: marker?.[1] ?? 'paragraph', words, firstWord: wordCount })
    for (const raw of words) {
      const normalized = normalize(raw)
      if (DASH_ONLY.test(normalized)) {
        const previous = tokens.at(-1)
        if (previous && previous.pause !== 'paragraph') previous.pause = 'sentence'
        wordCount++
        continue
      }
      const parts = splitJoined(normalized)
      parts.forEach((part) =>
        tokens.push({
          text: part,
          pause: pauseAfter(part),
          word: wordCount,
          imagesAfter: [],
        }),
      )
      wordCount++
    }
    if (tokens.length > 0) tokens[tokens.length - 1].pause = 'paragraph'
  }

  return { blocks, tokens }
}

function pivotIndex(letterCount: number): number {
  if (letterCount <= 1) return 0
  if (letterCount <= 5) return 1
  if (letterCount <= 9) return 2
  if (letterCount <= 13) return 3
  return Math.floor(letterCount / 4)
}

export function splitPivot(word: string): PivotParts {
  const start = [...word].findIndex((c) => ALNUM.test(c))
  if (start === -1) return { before: '', pivot: word, after: '' }
  let end = word.length
  while (!ALNUM.test(word[end - 1])) end--
  const core = word.slice(start, end)
  const i = pivotIndex(core.replace(/[^a-zA-Z0-9]/g, '').length)
  return {
    before: word.slice(0, start) + core.slice(0, i),
    pivot: core[i] ?? '',
    after: core.slice(i + 1) + word.slice(end),
  }
}

export const RAMP_WORDS = 10
const RAMP_START = 0.3

export function rampedWpm(wpm: number, wordsSinceStart: number): number {
  if (wordsSinceStart >= RAMP_WORDS) return wpm
  const t = Math.max(0, wordsSinceStart) / RAMP_WORDS
  const eased = 1 - (1 - t) * (1 - t)
  const start = wpm * RAMP_START
  return Math.round(start + (wpm - start) * eased)
}

export function delayMs(token: Token, wpm: number, pacing: Pacing): number {
  const base = Math.round(60_000 / wpm)
  return token.pause === 'none' ? base : base * pacing[token.pause]
}

export function imagePauseMs(token: Token, pacing: Pacing): number {
  return token.imagesAfter.length * pacing.imageMs
}

export function totalSeconds(tokens: Token[], wpm: number, pacing: Pacing, from = 0): number {
  let ms = 0
  for (let i = from; i < tokens.length; i++) ms += delayMs(tokens[i], wpm, pacing) + imagePauseMs(tokens[i], pacing)
  return ms / 1000
}
