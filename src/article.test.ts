// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { cleanPage, cleanSelection } from './article'

const NYT_LIKE_SELECTION = `
<html><body><!--StartFragment-->
<div class="css-1"><p class="css-ad">Advertisement</p><a href="#after-top">SKIP ADVERTISEMENT</a></div>
<p>Supported by</p>
<header>
  <h1>City Council Approves New Transit Plan</h1>
  <p class="css-summary">The vote ends a two-year fight over how to fund buses and trains across the region.</p>
</header>
<figure><img src="https://static01.nyt.com/images/transit.jpg" width="600"><figcaption>Commuters at the station on Monday.<span>Credit...Jane Doe for The New York Times</span></figcaption></figure>
<section name="articleBody">
  <div class="StoryBodyCompanionColumn">
    <p>The City Council voted 9 to 4 on Tuesday to approve a transit plan that will expand bus service, officials said.</p>
    <p>“This is the most important vote we have taken in a decade,” said the council president, Maria Lopez.</p>
  </div>
  <div id="top-wrapper"><p>Advertisement</p><p><a href="#">SKIP ADVERTISEMENT</a></p></div>
  <div class="newsletter-promo"><p>Sign up for the Morning newsletter. Get the news you need to start your day.</p></div>
  <div class="StoryBodyCompanionColumn">
    <p>Opponents argued that the plan would raise fares<style>.cite{color:red}</style><span hidden>secret</span> for riders in the outer neighborhoods.</p>
    <h2>What happens next</h2>
    <ul><li>Public hearings begin in March.</li><li>Construction could start next year.</li></ul>
  </div>
  <ul><li><a href="/a">Read more: How the subway got here</a></li><li><a href="/b">Transit budget explained</a></li></ul>
</section>
<p>Share full article</p>
<div><h2>Background</h2><span>[edit | edit source]</span></div>
<p>[1] is a real sentence that starts with a footnote marker.</p>
<!--EndFragment--></body></html>`

describe('cleanSelection', () => {
  const result = cleanSelection(NYT_LIKE_SELECTION)
  const blocks = result.text.split('\n\n')

  it('keeps the headline, summary, paragraphs, subheads and list items in order', () => {
    expect(blocks).toEqual([
      '# City Council Approves New Transit Plan',
      'The vote ends a two-year fight over how to fund buses and trains across the region.',
      '![Commuters at the station on Monday.](https://static01.nyt.com/images/transit.jpg)',
      'The City Council voted 9 to 4 on Tuesday to approve a transit plan that will expand bus service, officials said.',
      '“This is the most important vote we have taken in a decade,” said the council president, Maria Lopez.',
      'Opponents argued that the plan would raise fares for riders in the outer neighborhoods.',
      '# What happens next',
      '- Public hearings begin in March.',
      '- Construction could start next year.',
      '# Background',
      '[1] is a real sentence that starts with a footnote marker.',
    ])
  })

  it('drops ads, captions, credits, promos and link lists', () => {
    expect(result.text).not.toMatch(/advertisement|credit|sign up|read more|share full|supported by|budget explained/i)
    expect(result.removed).toBeGreaterThanOrEqual(6)
  })

  it('returns nothing for markup without readable text or photos', () => {
    expect(cleanSelection('<html><body><img src="x"><p>Advertisement</p></body></html>').text).toBe('')
  })
})

describe('cleanSelection images', () => {
  const html = `<html><body>
    <p>Intro paragraph that sets the scene for the photos below.</p>
    <img src="https://cdn.example.com/logo.png" alt="Site logo">
    <img src="https://cdn.example.com/dot.gif" width="1" height="1">
    <p><img data-src="https://cdn.example.com/lazy.jpg" src="data:image/gif;base64,R0lGOD"></p>
    <div class="wp-caption"><img srcset="https://cdn.example.com/s.jpg 400w, https://cdn.example.com/l.jpg 1200w"><p class="wp-caption-text">A crowd outside. Photo credit below.</p></div>
    <figure><img src="/relative.jpg"><figcaption>No address to resolve against.</figcaption></figure>
    <p>Closing paragraph.</p>
  </body></html>`
  const blocks = cleanSelection(html).text.split('\n\n')

  it('keeps photos in place, using lazy and largest sources, and skips icons, pixels and unresolvable links', () => {
    expect(blocks).toEqual([
      'Intro paragraph that sets the scene for the photos below.',
      '![](https://cdn.example.com/lazy.jpg)',
      '![A crowd outside. Photo credit below.](https://cdn.example.com/l.jpg)',
      'Closing paragraph.',
    ])
  })
})

const FULL_PAGE = `
<html><head>
  <title>City Council Approves New Transit Plan - The New York Times</title>
  <meta name="description" content="The vote ends a two-year fight over how to fund buses and trains across the region.">
</head><body>
  <nav><a href="/">Home</a><a href="/world">World</a><a href="/us">U.S.</a></nav>
  <div class="ad-banner"><p>Advertisement</p></div>
  <main><article>
    <header><h1>City Council Approves New Transit Plan</h1></header>
    <section name="articleBody">
      ${'<p>The City Council voted 9 to 4 on Tuesday to approve a transit plan that will expand bus service across the region, officials said, after months of debate.</p>'.repeat(6)}
      <div class="newsletter-promo"><p>Sign up for the Morning newsletter. Get the news you need to start your day.</p></div>
      <p>Opponents argued that the plan would raise fares for riders in the outer neighborhoods and cut service at night.</p>
    </section>
  </article></main>
  <footer><p>© 2026 The New York Times Company</p><a href="/privacy">Privacy</a></footer>
</body></html>`

describe('cleanPage', () => {
  const page = cleanPage(FULL_PAGE, 'https://www.nytimes.com/2026/12/09/nyregion/transit.html')
  const blocks = page.text.split('\n\n')

  it('finds the article, its headline and its summary and leaves the page chrome behind', () => {
    expect(blocks[0]).toBe('# City Council Approves New Transit Plan')
    expect(blocks[1]).toBe('The vote ends a two-year fight over how to fund buses and trains across the region.')
    expect(blocks.at(-1)).toMatch(/^Opponents argued/)
    expect(page.text).not.toMatch(/Home|World|Advertisement|Sign up|© 2026|Privacy/)
  })
})

describe('page-level classes', () => {
  it('does not mistake page wrappers flagged as sponsored or ad-supported for clutter', () => {
    const html = `<html class="has-ads"><body class="story has-sponsorship"><main class="promo-enabled"><article class="story ad-supported">
      <h1>Courts side with workers</h1>
      ${'<p>Workers displaced by new software have won several cases in court this year, according to lawyers who follow labor law.</p>'.repeat(5)}
      <div class="bucketwrap image"><img src="https://media.example.org/court.jpg"><div class="caption">Outside the courthouse.</div></div>
      ${'<p>Employees say they still worry about their jobs, even as judges rule against companies that fire them without cause.</p>'.repeat(5)}
      <div class="sponsor-message"><p>Support comes from our sponsors and listeners like you.</p></div>
    </article></main></body></html>`
    const page = cleanPage(html, 'https://news.example.org/story')
    expect(page.text).toContain('![Outside the courthouse.](https://media.example.org/court.jpg)')
    expect(page.text).not.toContain('Support comes from')
    expect(cleanSelection(html).text).toContain('https://media.example.org/court.jpg')
  })
})

describe('NPR-style photos', () => {
  it('keeps the caption from a credit-caption box, drops credits and caption toggles, and skips byline headshots', () => {
    const html = `<html><body><article>
      <div class="byline"><div class="byline__photo"><img src="https://media.example.org/reporter.jpg" alt="Photo of the reporter"></div><p>By A. Reporter</p></div>
      ${'<p>Workers displaced by new software have won several cases in court this year, according to lawyers who follow labor law.</p>'.repeat(4)}
      <div class="bucketwrap image large">
        <div class="imagewrap"><picture><img src="https://media.example.org/airport.jpg" alt="Travelers"></picture></div>
        <div class="credit-caption">
          <div class="caption-wrap"><div class="caption"><p>Travelers walk past an advertisement at the airport.<b class="credit">Jane Doe/Agency</b><b class="hide-caption"><b>hide caption</b></b></p></div></div>
          <button class="toggle-caption"><b>toggle caption</b><abbr>i</abbr></button>
          <span class="credit">Jane Doe/Agency</span>
        </div>
      </div>
      ${'<p>Employees say they still worry about their jobs, even as judges rule against companies that fire them without cause.</p>'.repeat(4)}
    </article></body></html>`
    const text = cleanPage(html, 'https://news.example.org/story').text
    expect(text).toContain('![Travelers walk past an advertisement at the airport.](https://media.example.org/airport.jpg)')
    expect(text).not.toMatch(/reporter\.jpg|Jane Doe|hide caption|toggle caption/)
  })
})
