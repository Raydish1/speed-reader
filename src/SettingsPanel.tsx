import { FONTS, HIGHLIGHT_COLORS, type Settings } from './settings'

type Update = <K extends keyof Settings>(key: K, value: Settings[K]) => void

type SliderProps = {
  label: string
  value: number
  display: string
  min: number
  max: number
  step: number
  marks: string[]
  onChange: (v: number) => void
}

function Slider({ label, value, display, min, max, step, marks, onChange }: SliderProps) {
  return (
    <label className="setting">
      <span className="setting-head">
        <span className="muted">{label}</span>
        <b>{display}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onKeyDown={(e) => e.code === 'Space' && e.preventDefault()}
      />
      <span className="marks muted small">
        {marks.map((m) => <span key={m}>{m}</span>)}
      </span>
    </label>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <span className="toggle-row">
      <span className="muted">{label}</span>
      <button role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)} />
    </span>
  )
}

export function SettingsPanel({ settings, update }: { settings: Settings; update: Update }) {
  return (
    <section className="settings">
      <Slider
        label="Speed" value={settings.wpm} display={`${settings.wpm} WPM`}
        min={100} max={1600} step={25} marks={['100', '1600']}
        onChange={(v) => update('wpm', v)}
      />
      <Slider
        label="Font Size" value={settings.fontSize} display={`${settings.fontSize}px`}
        min={48} max={160} step={4} marks={['48px', '160px']}
        onChange={(v) => update('fontSize', v)}
      />
      <Slider
        label="Sentence Pause" value={settings.sentencePause} display={`${settings.sentencePause}x`}
        min={1} max={10} step={0.5} marks={['1x', '10x']}
        onChange={(v) => update('sentencePause', v)}
      />
      <Slider
        label="Comma Pause" value={settings.commaPause} display={`${settings.commaPause}x`}
        min={1} max={5} step={0.25} marks={['1x', '5x']}
        onChange={(v) => update('commaPause', v)}
      />
      <Slider
        label="Paragraph Pause" value={settings.paragraphPause} display={`${settings.paragraphPause}x`}
        min={1} max={10} step={0.5} marks={['1x', '10x']}
        onChange={(v) => update('paragraphPause', v)}
      />
      <Slider
        label="Image Pause" value={settings.imagePause} display={settings.imagePause ? `${settings.imagePause}s` : 'Off'}
        min={0} max={6} step={0.5} marks={['Off', '6s']}
        onChange={(v) => update('imagePause', v)}
      />
      <Slider
        label="Letter Spacing" value={settings.letterSpacing} display={`${settings.letterSpacing.toFixed(2)}em`}
        min={-0.1} max={0.3} step={0.01} marks={['Tight', 'Wide']}
        onChange={(v) => update('letterSpacing', v)}
      />
      <Slider
        label="Focus Position" value={settings.focusOffset} display={`${settings.focusOffset}%`}
        min={-30} max={30} step={1} marks={['Left', 'Center', 'Right']}
        onChange={(v) => update('focusOffset', v)}
      />

      <div className="setting">
        <span className="muted">Highlight Color</span>
        <div className="swatches">
          {Object.entries(HIGHLIGHT_COLORS).map(([name, color]) => (
            <button
              key={name}
              title={name}
              aria-label={name}
              aria-pressed={settings.highlight === name}
              className="swatch"
              style={{ background: color }}
              onClick={() => update('highlight', name as Settings['highlight'])}
            />
          ))}
        </div>
      </div>

      <div className="setting">
        <Toggle label="Show Progress While Reading" checked={settings.showProgress} onChange={(v) => update('showProgress', v)} />
        <Toggle label="Show Article While Reading" checked={settings.showArticle} onChange={(v) => update('showArticle', v)} />
      </div>

      <div className="setting wide">
        <span className="muted">Font</span>
        <div className="fonts">
          {FONTS.map((font) => (
            <button
              key={font}
              className="btn font-btn"
              aria-pressed={settings.font === font}
              style={{ fontFamily: `"${font}", monospace` }}
              onClick={() => update('font', font)}
            >
              {font}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
