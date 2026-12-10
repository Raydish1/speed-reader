import { HIGHLIGHT_COLORS, type Settings } from './settings'
import { splitPivot } from './text'
import type { Reader } from './useReader'

export function WordDisplay({ reader, settings }: { reader: Reader; settings: Settings }) {
  const { before, pivot, after } = splitPivot(reader.current?.text ?? '')
  const sideWidth = Math.max(300, settings.fontSize * 6)

  return (
    <div
      className={reader.playing ? 'stage stage-full' : 'stage'}
      role="button"
      aria-label={reader.playing ? 'Tap to pause' : 'Tap to play'}
      onClick={reader.toggle}
    >
      {reader.finished ? (
        <span className="muted done">Finished. Press R to read again.</span>
      ) : (
        <div
          className="word"
          style={{
            fontSize: settings.fontSize,
            fontFamily: `"${settings.font}", monospace`,
            letterSpacing: `${settings.letterSpacing}em`,
            transform: `translateX(${settings.focusOffset}%)`,
          }}
        >
          <span className="word-before" style={{ width: sideWidth }}>{before}</span>
          <span style={{ color: HIGHLIGHT_COLORS[settings.highlight] }}>{pivot}</span>
          <span className="word-after" style={{ width: sideWidth }}>{after}</span>
        </div>
      )}
      {reader.playing && settings.showProgress && (
        <div className="stage-progress">
          <div className="bar"><div style={{ width: `${reader.progress}%` }} /></div>
          <span className="muted">
            {reader.position.toLocaleString()} / {reader.tokens.length.toLocaleString()} ·{' '}
            {reader.currentWpm} WPM · {formatTime(reader.remainingSeconds)} left
          </span>
        </div>
      )}
    </div>
  )
}

export function formatTime(seconds: number): string {
  const s = Math.round(seconds)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m >= 60) {
    const h = Math.floor(m / 60)
    return m % 60 ? `${h}h ${m % 60}m` : `${h}h`
  }
  return s % 60 ? `${m}m ${s % 60}s` : `${m}m`
}
