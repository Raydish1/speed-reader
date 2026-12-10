import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { About } from './About'
import { cleanPage } from './article'
import { Bookmarklet } from './Bookmarklet'
import { FileDrop } from './FileDrop'
import { decodePageHash } from './pageImport'
import { PasteBox } from './PasteBox'
import { ReaderView } from './ReaderView'
import { SettingsPanel } from './SettingsPanel'
import { useSettings } from './settings'
import { parseDocument, totalSeconds, type Pacing } from './text'
import { useReader } from './useReader'
import { formatTime } from './WordDisplay'

export function App() {
  const [settings, update] = useSettings()
  const [draft, setDraft] = useState('')
  const [text, setText] = useState<string | null>(null)
  const pacing: Pacing = useMemo(
    () => ({
      comma: settings.commaPause,
      sentence: settings.sentencePause,
      paragraph: settings.paragraphPause,
      imageMs: settings.imagePause * 1000,
    }),
    [settings.commaPause, settings.sentencePause, settings.paragraphPause, settings.imagePause],
  )
  const reader = useReader(text ?? '', settings.wpm, pacing)
  const deferredDraft = useDeferredValue(draft)
  const draftTokens = useMemo(() => parseDocument(deferredDraft).tokens, [deferredDraft])
  const [importError, setImportError] = useState<string | null>(null)

  useEffect(() => {
    const importFromHash = async () => {
      const page = await decodePageHash(window.location.hash)
      if (!page) return
      history.replaceState(null, '', window.location.pathname + window.location.search)
      const article = cleanPage(page.html, page.url)
      if (!article.text) {
        setImportError(`Couldn't find an article on ${new URL(page.url).hostname}. Try selecting it and pasting instead.`)
        setText(null)
        return
      }
      setImportError(null)
      setDraft(article.text)
      setText(article.text)
    }
    importFromHash()
    window.addEventListener('hashchange', importFromHash)
    return () => window.removeEventListener('hashchange', importFromHash)
  }, [])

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
          {importError && <p className="paste-note small error">{importError}</p>}
          <FileDrop onText={setDraft} />
          <div className="divider"><span>Or paste text below</span></div>
          <PasteBox value={draft} onChange={setDraft} />
          {draftTokens.length > 0 && (
            <p className="muted center small estimate">
              {draftTokens.length.toLocaleString()} words · about{' '}
              {formatTime(totalSeconds(draftTokens, settings.wpm, pacing))} at {settings.wpm} WPM
            </p>
          )}
          <div className="row center">
            <button className="btn primary lg" disabled={!draft.trim()} onClick={() => setText(draft)}>
              Start Reading
            </button>
            <button className="btn lg" disabled={!draft} onClick={() => setDraft('')}>Clear</button>
          </div>
          <Bookmarklet />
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
