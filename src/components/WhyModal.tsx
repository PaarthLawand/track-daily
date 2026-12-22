import { useEffect, useState } from 'react'
import { Check, Pencil, X } from 'lucide-react'

interface WhyModalProps {
  open: boolean
  note: string
  onClose: () => void
  onSave: (nextNote: string) => void
}

export function WhyModal({ open, note, onClose, onSave }: WhyModalProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(note)

  useEffect(() => {
    if (open) {
      setDraft(note)
      setEditing(note.trim().length === 0)
    }
  }, [open, note])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const handleSave = () => {
    onSave(draft.trim())
    setEditing(false)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] p-0 sm:items-center sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="why-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 pb-8 sm:pb-6 shadow-[var(--shadow-md)]"
      >
        <div className="mb-4 flex items-center justify-between">
          <p
            id="why-modal-title"
            className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--accent)]"
          >
            Why you started
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {editing ? (
          <div className="space-y-4">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={5}
              autoFocus
              placeholder="Write a short note to your future self about why this matters..."
              className="w-full resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-3.5 font-serif-display text-[17px] leading-relaxed text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              {note.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(note)
                    setEditing(false)
                  }}
                  className="rounded-full px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-muted)]"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-[13px] font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Check className="h-3.5 w-3.5" />
                Save note
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <blockquote className="font-serif-display text-[21px] leading-[1.5] text-[var(--text)] italic">
              “{note}”
            </blockquote>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text)]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit note
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--surface-muted)] px-4 py-1.5 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--border)]"
              >
                Back to work
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
