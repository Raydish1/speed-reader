import { useRef, useState } from 'react'
import { ACCEPT, extractText } from './extract'

type Status = { kind: 'idle' } | { kind: 'loading'; name: string } | { kind: 'error'; message: string }

export function FileDrop({ onText }: { onText: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })

  const load = async (file: File | undefined) => {
    if (!file) return
    setStatus({ kind: 'loading', name: file.name })
    try {
      onText(await extractText(file))
      setStatus({ kind: 'idle' })
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : 'Could not read this file.' })
    }
  }

  return (
    <div
      className={dragging ? 'drop dragging' : 'drop'}
      role="button"
      tabIndex={0}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        load(e.dataTransfer.files[0])
      }}
    >
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          load(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <path d="M17 8l-5-5-5 5" />
        <path d="M12 3v12" />
      </svg>
      {status.kind === 'loading' ? (
        <p>Extracting text from {status.name}…</p>
      ) : (
        <p>Drop a PDF, DOCX, or EPUB file here, or click to browse</p>
      )}
      {status.kind === 'error' ? (
        <p className="error small">{status.message}</p>
      ) : (
        <p className="muted small">Max file size: 10MB · Files never leave your device</p>
      )}
    </div>
  )
}
