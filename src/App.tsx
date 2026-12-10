import { useDeferredValue, useMemo, useState } from 'react'
import { About } from './About'
import { FileDrop } from './FileDrop'
import { ReaderView } from './ReaderView'
import { SettingsPanel } from './SettingsPanel'
import { useSettings } from './settings'
import { parseDocument, totalSeconds } from './text'
import { useReader } from './useReader'
import { formatTime } from './WordDisplay'

export function App() {
  const [settings, update] = useSettings()
  const [draft, setDraft] = useState('')
  const [text, setText] = useState<string | null>(null)
  const reader = useReader(text ?? '', settings.wpm, settings.sentencePause, settings.commaPause)
  const deferredDraft = useDeferredValue(draft)
  const draftTokens = useMemo(() => parseDocument(deferredDraft).tokens, [deferredDraft])

  return (
    <>
      <header className="topbar">
        <span className="logo">speed<b>r</b>eader</span>
        <button className="btn icon" title="Toggle dark mode" onClick={() => update('dark', !settings.dark)}>
          {settings.dark ? '☀' : '☾'}
        </button>
      </header>

      {text === null ? (
        <main className="home">
          <h1>Free online speed reading</h1>
          <p className="muted center">One word at a time, at the speed you choose.</p>
          <FileDrop onText={setDraft} />
          <div className="divider"><span>Or paste text below</span></div>
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste your text here..." />
          {draftTokens.length > 0 && (
            <p className="muted center small estimate">
              {draftTokens.length.toLocaleString()} words · about{' '}
              {formatTime(totalSeconds(draftTokens, settings.wpm, {
                sentence: settings.sentencePause,
                comma: settings.commaPause,
              }))} at {settings.wpm} WPM
            </p>
          )}
          <div className="row center">
            <button className="btn primary lg" disabled={!draft.trim()} onClick={() => setText(draft)}>
              Start Reading
            </button>
            <button className="btn lg" disabled={!draft} onClick={() => setDraft('')}>Clear</button>
          </div>
          <About />
        </main>
      ) : (
        <ReaderView reader={reader} settings={settings} onBack={() => setText(null)}>
          <SettingsPanel settings={settings} update={update} />
        </ReaderView>
      )}
    </>
  )
}
