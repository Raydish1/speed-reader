# Speed Reader

A free, private RSVP (Rapid Serial Visual Presentation) speed reader that runs entirely in the browser. Paste text or drop in a PDF, DOCX, EPUB or TXT file, and the words flash one at a time with a highlighted pivot letter held at a fixed focus point.

## Features

- Adjustable speed from 100 to 1600 WPM. Each run eases in from 30% speed over the first ten words.
- A longer pause at sentence ends (1x to 10x) and a shorter one after commas, semicolons and colons (1x to 5x, default 1.5x). Abbreviations such as `Dr.`, initialisms such as `U.S.`, decimals and ellipses do not count as sentence ends.
- Hyphenated and slashed compounds split into separate words. URLs, emails, dates and times stay whole.
- Font, font size, letter spacing, focus position and highlight color are configurable and saved in local storage.
- Light and dark themes.
- Keyboard shortcuts: `Space` plays or pauses, `R` restarts, `Esc` goes back, `←` and `→` skip back or forward 15 words while playing, or 10 when paused (hold `Shift` for 100).

## Development

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests for the text engine
npm run build
```

`src/text.ts` holds the tokenizer, pivot-letter and timing logic. `src/useReader.ts` drives playback, and `src/extract.ts` parses uploaded files.
