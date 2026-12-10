# Speed Reader

A free, private RSVP (Rapid Serial Visual Presentation) speed reader that runs entirely in the browser. Paste text or drop in a PDF, DOCX, EPUB or TXT file, and the words flash one at a time with a highlighted pivot letter held at a fixed focus point.

## Features

- Adjustable speed from 100 to 1600 WPM. Each run eases in from 30% speed over the first ten words.
- A longer pause between paragraphs (1x to 10x, default 3.5x) and at sentence ends and em dashes (1x to 10x) and a shorter one after commas, semicolons and colons (1x to 5x, default 1.5x). Abbreviations such as `Dr.`, initialisms such as `U.S.`, decimals and ellipses do not count as sentence ends.
- Hyphenated and slashed compounds split into separate words. URLs, emails, dates and times stay whole.
- Font, font size, letter spacing, focus position and highlight color are configurable and saved in local storage.
- Light and dark themes.
- Pasting from a web page keeps headings, paragraphs, quotes and lists, and drops ads, captions, photo credits, share and sign-up prompts and link lists. A note shows what was removed, with a way back to the original paste.
- The reader shows the formatted article under the flashing word, highlights the current word and scrolls along. Click any word to jump there.
- At each image the reader pauses (2 seconds by default, adjustable, or off) and centers the image in the article view. Images are sized to fit the article view.
- A **Speed read this** bookmarklet (on the home screen) sends the article you are viewing straight into the reader. It compresses the page into the URL fragment, so nothing goes to a server. The app must be running at the address the bookmarklet was made from.
- Keyboard shortcuts: `Space` plays or pauses, `R` restarts, `Esc` goes back, `←` and `→` skip back or forward 15 words while playing, or 10 when paused (hold `Shift` for 100).

## Development

```sh
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests, plus any page snapshots saved in fixtures/
npm run build
```

`src/text.ts` parses text into blocks and tokens and holds the pivot-letter and timing logic. `src/article.ts` cleans pasted HTML and whole pages, and `src/pageImport.ts` builds the bookmarklet and decodes what it sends. `src/useReader.ts` drives playback, and `src/extract.ts` parses uploaded files.

To check article extraction across many sites, save article pages as `fixtures/sites/<name>.html` (the folder is git-ignored) and run `EVAL=1 npx vitest run src/images.eval.test.ts`. It reports, per page, how many of the article's long paragraphs and photos came through and which were missed or added.
