import { useState, type ClipboardEvent } from 'react'
import { cleanSelection } from './article'

type Note = { kept: number; removed: number; original: string }

export function PasteBox({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const [note, setNote] = useState<Note | null>(null)

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData('text/html')
    if (!html) return
    const cleaned = cleanSelection(html)
    if (!cleaned.text) return
    e.preventDefault()
    const { selectionStart, selectionEnd } = e.currentTarget
    const before = value.slice(0, selectionStart)
    const after = value.slice(selectionEnd)
    const gap = (s: string) => (s && !s.endsWith('\n\n') ? '\n\n' : '')
    onChange(before + gap(before) + cleaned.text + (after ? '\n\n' : '') + after)
    setNote({
      kept: cleaned.kept,
      removed: cleaned.removed,
      original: before + e.clipboardData.getData('text/plain') + after,
    })
  }

  return (
    <>
      <textarea
        value={value}
        placeholder="Paste your text here..."
        onPaste={onPaste}
        onChange={(e) => {
          setNote(null)
          onChange(e.target.value)
        }}
      />
      {note && (
        <p className="paste-note small">
          Kept {note.kept} paragraphs and headings
          {note.removed > 0 && <>, removed {note.removed} ads, captions and links</>}. Lines starting with # are headings.{' '}
          <button
            className="link"
            onClick={() => {
              onChange(note.original)
              setNote(null)
            }}
          >
            Use the original paste instead
          </button>
        </p>
      )}
    </>
  )
}
