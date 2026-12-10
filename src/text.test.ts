import { describe, expect, it } from 'vitest'
import { parseDocument, rampedWpm, splitPivot, totalSeconds, type Block } from './text'

const wordsOf = (b: Block) => (b.kind === 'image' ? [] : b.words)

const tokenize = (s: string) => parseDocument(s).tokens

const words = (s: string) => tokenize(s).map((t) => t.text)
const ends = (s: string) => tokenize(s).filter((t) => t.pause === 'sentence' || t.pause === 'paragraph').map((t) => t.text)
const commas = (s: string) => tokenize(s).filter((t) => t.pause === 'comma').map((t) => t.text)

describe('tokenize', () => {
  it('splits on whitespace and joiners but keeps urls and dates whole', () => {
    expect(words('well-known  and/or https://a.com/x-y 2024-01-05')).toEqual([
      'well', 'known', 'and', 'or', 'https://a.com/x-y', '2024-01-05',
    ])
  })

  it('marks sentence ends, skipping abbreviations, initialisms, decimals and ellipses', () => {
    expect(ends('Dr. Smith paid $3.50 in the U.S. today. Wait... really? "Yes."')).toEqual([
      'today.', 'really?', '"Yes."',
    ])
  })

  it('marks comma-style pauses after commas, semicolons and colons', () => {
    expect(commas('Well, first; then "this," and (that): done, 10:30 well-known, end.')).toEqual([
      'Well,', 'first;', '"this,"', '(that):', 'done,', 'known,',
    ])
  })

  it('normalizes smart quotes and double dashes', () => {
    expect(words('“hi”--there')).toEqual(['"hi"—', 'there'])
  })
})

describe('dashes', () => {
  const pauses = (s: string) => tokenize(s).map((t) => `${t.text}:${t.pause}`)

  it('pauses like a period at an em dash, keeping the dash on the word before it', () => {
    expect(pauses('He paused—then left town')).toEqual(['He:none', 'paused—:sentence', 'then:none', 'left:none', 'town:paragraph'])
    expect(pauses('He paused -- then left town')).toEqual(['He:none', 'paused:sentence', 'then:none', 'left:none', 'town:paragraph'])
    expect(pauses('He paused – then left town')).toEqual(['He:none', 'paused:sentence', 'then:none', 'left:none', 'town:paragraph'])
    expect(pauses('“But—” she said')).toEqual(['"But—":sentence', 'she:none', 'said:paragraph'])
  })

  it('does not pause at hyphens, slashes or number ranges', () => {
    expect(pauses('a well-known and/or 1990–2000 era')).toEqual([
      'a:none', 'well:none', 'known:none', 'and:none', 'or:none', '1990:none', '2000:none', 'era:paragraph',
    ])
  })

  it('keeps a spaced dash in the article but not in the reader', () => {
    const doc = parseDocument('Wait — what')
    expect(wordsOf(doc.blocks[0])).toEqual(['Wait', '—', 'what'])
    expect(doc.tokens.map((t) => [t.text, t.word])).toEqual([['Wait', 0], ['what', 2]])
    expect(parseDocument('—').tokens).toEqual([])
  })
})

describe('splitPivot', () => {
  it.each([
    ['a', '', 'a', ''],
    ['The', 'T', 'h', 'e'],
    ['reading', 're', 'a', 'ding'],
    ['"Hello,"', '"H', 'e', 'llo,"'],
    ['—', '', '—', ''],
  ])('%s', (word, before, pivot, after) => {
    expect(splitPivot(word)).toEqual({ before, pivot, after })
  })
})

describe('timing', () => {
  it('ramps from 30% to full speed over the first ten words', () => {
    expect(rampedWpm(300, 0)).toBe(90)
    expect(rampedWpm(300, 10)).toBe(300)
    expect(rampedWpm(300, 5)).toBeGreaterThan(90)
  })

  it('applies comma, sentence and paragraph pause multipliers to the estimate', () => {
    const pauses = { comma: 1.5, sentence: 2, paragraph: 3, imageMs: 0 }
    expect(totalSeconds(tokenize('One, two. Three'), 300, pauses)).toBeCloseTo(1.3)
    expect(totalSeconds(tokenize('One, two. Three'), 300, { comma: 1, sentence: 1, paragraph: 1, imageMs: 0 })).toBeCloseTo(0.6)
  })
})

describe('parseDocument', () => {
  it('splits blocks on blank lines and reads heading, quote and list markers', () => {
    const doc = parseDocument('# Big News\n\nFirst para\nstill first.\n\n> A quote\n\n- an item')
    expect(doc.blocks.map((b) => [b.kind, wordsOf(b).join(' ')])).toEqual([
      ['heading', 'Big News'],
      ['paragraph', 'First para still first.'],
      ['quote', 'A quote'],
      ['item', 'an item'],
    ])
  })

  it('treats single lines as blocks when the text has no blank lines', () => {
    expect(parseDocument('Line one\nLine two').blocks.map((b) => wordsOf(b))).toEqual([['Line', 'one'], ['Line', 'two']])
  })

  it('maps split tokens back to the original word and keeps its original spelling', () => {
    const doc = parseDocument('A well-known “quote”')
    expect(doc.tokens.map((t) => [t.text, t.word])).toEqual([['A', 0], ['well', 1], ['known', 1], ['"quote"', 2]])
    expect(wordsOf(doc.blocks[0])).toEqual(['A', 'well-known', '“quote”'])
  })

  it('pauses for a paragraph at the end of every block, even without punctuation', () => {
    const doc = parseDocument('# Heading\n\nBody text. More')
    expect(doc.tokens.map((t) => t.pause)).toEqual(['paragraph', 'none', 'sentence', 'paragraph'])
  })

  it('keeps the paragraph pause when the next paragraph starts with a dash', () => {
    expect(parseDocument('First ends\n\n— Second').tokens.map((t) => t.pause)).toEqual(['none', 'paragraph', 'paragraph'])
  })

  it('keeps image lines as image blocks that are shown but not read', () => {
    const doc = parseDocument('Before.\n\n![A [rare] photo](https://img.example.com/a_(1).jpg)\n\n![x](javascript:alert(1))\n\nAfter.')
    expect(doc.blocks[1]).toEqual({
      kind: 'image',
      media: [{ type: 'image', src: 'https://img.example.com/a_(1).jpg' }],
      caption: 'A [rare] photo',
    })
    expect(doc.blocks[2].kind).toBe('paragraph')
    expect(doc.tokens.map((t) => t.text)).toEqual(['Before.', '![x](javascript:alert(1))', 'After.'])
  })

  it('reads a group of photos and looping videos that share one caption', () => {
    const doc = parseDocument('![Three views](https://a.com/1.jpg https://a.com/2.webp https://v.com/loop_480p.mp4)')
    expect(doc.blocks).toEqual([
      {
        kind: 'image',
        caption: 'Three views',
        media: [
          { type: 'image', src: 'https://a.com/1.jpg' },
          { type: 'image', src: 'https://a.com/2.webp' },
          { type: 'video', src: 'https://v.com/loop_480p.mp4' },
        ],
      },
    ])
  })

  it('records which images follow each word and adds the image pause to the estimate', () => {
    const doc = parseDocument('Before it.\n\n![a](https://a.com/1.jpg)\n\n![b](https://a.com/2.jpg)\n\nAfter.')
    expect(doc.tokens.map((t) => [t.text, t.imagesAfter])).toEqual([['Before', []], ['it.', [1, 2]], ['After.', []]])
    const pacing = { comma: 1, sentence: 1, paragraph: 1, imageMs: 2000 }
    expect(totalSeconds(doc.tokens, 300, pacing)).toBeCloseTo(0.6 + 4)
    expect(totalSeconds(doc.tokens, 300, { ...pacing, imageMs: 0 })).toBeCloseTo(0.6)
  })
})
