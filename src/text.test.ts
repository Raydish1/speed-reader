import { describe, expect, it } from 'vitest'
import { rampedWpm, splitPivot, tokenize, totalSeconds } from './text'

const words = (s: string) => tokenize(s).map((t) => t.text)
const ends = (s: string) => tokenize(s).filter((t) => t.pause === 'sentence').map((t) => t.text)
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
    expect(words('“hi”--there')).toEqual(['"hi"', 'there'])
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

  it('applies sentence and comma pause multipliers to the estimate', () => {
    const pauses = { sentence: 2, comma: 1.5 }
    expect(totalSeconds(tokenize('One, two. Three'), 300, pauses)).toBeCloseTo(0.9)
    expect(totalSeconds(tokenize('One, two. Three'), 300, { sentence: 1, comma: 1 })).toBeCloseTo(0.6)
  })
})
