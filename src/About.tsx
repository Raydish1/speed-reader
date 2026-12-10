const FEATURES = [
  ['Read 2–3x faster', 'Words appear in one fixed spot, so your eyes stop scanning lines and you can comfortably reach 300–800+ WPM.'],
  ['Stay focused', 'One word at a time leaves nothing else to look at, which makes it easier to keep your attention on the text.'],
  ['Save time', 'Work through articles, papers and books in a fraction of the time, and slow down whenever the material gets dense.'],
]

const FAQ = [
  ['What is RSVP?', 'Rapid Serial Visual Presentation shows text one word at a time at a fixed point. One letter of each word is highlighted and kept in the same place, so your eyes never have to move.'],
  ['What speed should I start at?', 'Most people read 200–250 WPM normally. Start around 300 WPM and raise it gradually. Playback eases in over the first few words every time you press play.'],
  ['Why does it pause at the end of sentences?', 'A short extra pause after a sentence gives you time to absorb it. Adjust the multiplier with the Sentence Pause slider.'],
  ['Are my files uploaded anywhere?', 'No. PDF, DOCX and EPUB files are parsed in your browser and never leave your device. Settings are kept in local storage.'],
]

export function About() {
  return (
    <section className="about">
      <h2>Why speed read?</h2>
      <div className="features">
        {FEATURES.map(([title, body]) => (
          <div key={title} className="card">
            <h3>{title}</h3>
            <p className="muted">{body}</p>
          </div>
        ))}
      </div>
      <h2>Frequently asked questions</h2>
      {FAQ.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p className="muted">{a}</p>
        </details>
      ))}
    </section>
  )
}
