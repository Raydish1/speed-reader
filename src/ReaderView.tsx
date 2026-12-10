import { useEffect, useLayoutEffect, useRef } from 'react'
import { ArticleView } from './ArticleView'
import { HIGHLIGHT_COLORS, type Settings } from './settings'
import type { Reader } from './useReader'
import { WordDisplay, formatTime } from './WordDisplay'

type Props = {
  reader: Reader
  settings: Settings
  onBack: () => void
  children?: React.ReactNode
}

export function ReaderView({ reader, settings, onBack, children }: Props) {
  const pageScroll = useRef(0)
  const rememberScroll = () => {
    if (!reader.playing) pageScroll.current = window.scrollY
  }

  useLayoutEffect(() => {
    if (!reader.playing) window.scrollTo(0, pageScroll.current)
  }, [reader.playing])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return
      if (e.code === 'Space') {
        e.preventDefault()
        rememberScroll()
        reader.toggle()
      } else if (e.key === 'r' || e.key === 'R') {
        reader.restart()
      } else if (e.key === 'Escape') {
        if (reader.playing) reader.pause()
        else onBack()
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target instanceof HTMLInputElement)) {
        const step = reader.playing ? 15 : e.shiftKey ? 100 : 10
        reader.skip(e.key === 'ArrowLeft' ? -step : step)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reader, onBack])

  const canSkipBack = reader.started && !reader.playing && reader.index > 0
  const showArticle = reader.blocks.length > 0 && (settings.showArticle || !reader.playing)
  const count = `${reader.position.toLocaleString()} / ${reader.tokens.length.toLocaleString()}`

  return (
    <main className={reader.playing ? 'reader playing' : 'reader'} onClickCapture={rememberScroll}>
      <div className={showArticle ? 'focus with-article' : 'focus'}>
        <WordDisplay reader={reader} settings={settings} />

        {reader.playing ? (
          settings.showProgress && (
            <div className="play-progress">
              <div className="bar"><div style={{ width: `${reader.progress}%` }} /></div>
              <span className="muted small">
                {count} · {reader.currentWpm} WPM · {formatTime(reader.remainingSeconds)} left
              </span>
            </div>
          )
        ) : (
          <>
            <div className="bar"><div style={{ width: `${reader.progress}%` }} /></div>
            <p className="muted center">
              {count} words · {formatTime(reader.totalSeconds)} total
              {reader.started && !reader.finished && <> · {formatTime(reader.remainingSeconds)} left</>}
            </p>
            <div className="row center">
              <button className="btn icon" title="New text (Esc)" onClick={onBack}>←</button>
              <button className="btn icon" title="Restart (R)" onClick={reader.restart}>↺</button>
              <button className="btn primary play" title="Play/Pause (Space)" onClick={reader.toggle}>▶ Play</button>
            </div>
            {canSkipBack && (
              <div className="row center">
                <button className="btn" onClick={() => reader.skip(-100)}>⟲ −100</button>
                <button className="btn" onClick={() => reader.skip(-10)}>⟲ −10</button>
              </div>
            )}
          </>
        )}

        {showArticle && (
          <ArticleView
            blocks={reader.blocks}
            currentWord={reader.currentWord}
            viewingImage={reader.viewingImage}
            highlight={HIGHLIGHT_COLORS[settings.highlight]}
            onJump={reader.jumpToWord}
          />
        )}
      </div>

      {children}

      <p className="muted center small shortcuts">
        <span>Space: Play/Pause</span>
        <span>R: Restart</span>
        <span>← / →: Skip 15 while playing, 10 when paused (Shift: 100)</span>
        <span>Esc: Back</span>
        <span>Click a word in the article to jump there</span>
      </p>
    </main>
  )
}
