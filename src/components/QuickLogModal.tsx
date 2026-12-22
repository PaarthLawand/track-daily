import { useEffect, useState, type FormEvent } from 'react'
import { ChevronDown, X } from 'lucide-react'
import type { Category, StudyLog } from '../types'
import { getLocalDateString } from '../utils/date'

interface QuickLogModalProps {
  open: boolean
  categories: Category[]
  editingLog: StudyLog | null
  lastCategoryId?: string
  onClose: () => void
  onSave: (payload: {
    id?: string
    category_id: string
    topic: string
    minutes: number | null
    notes: string | null
    log_date: string
  }) => void
}

const TIME_PRESETS = [15, 30, 45, 60, 90, 120]

export function QuickLogModal({
  open,
  categories,
  editingLog,
  lastCategoryId,
  onClose,
  onSave,
}: QuickLogModalProps) {
  const activeCategories = categories.filter(
    (c) => !c.is_archived || c.id === editingLog?.category_id,
  )

  const [categoryId, setCategoryId] = useState('')
  const [topic, setTopic] = useState('')
  const [minutesStr, setMinutesStr] = useState('')
  const [notes, setNotes] = useState('')
  const [logDate, setLogDate] = useState(getLocalDateString())
  const [showOptional, setShowOptional] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editingLog) {
      setCategoryId(editingLog.category_id)
      setTopic(editingLog.topic)
      setMinutesStr(editingLog.minutes ? String(editingLog.minutes) : '')
      setNotes(editingLog.notes ?? '')
      setLogDate(editingLog.log_date)
      setShowOptional(Boolean(editingLog.notes || editingLog.log_date !== getLocalDateString()))
    } else {
      const preferred =
        (lastCategoryId && activeCategories.some((c) => c.id === lastCategoryId)
          ? lastCategoryId
          : activeCategories[0]?.id) ?? ''
      setCategoryId(preferred)
      setTopic('')
      setMinutesStr('')
      setNotes('')
      setLogDate(getLocalDateString())
      setShowOptional(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingLog])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const cleanTopic = topic.trim()
    if (!cleanTopic || !categoryId) return
    const parsedMinutes = minutesStr.trim() ? parseInt(minutesStr.trim(), 10) : null
    onSave({
      id: editingLog?.id,
      category_id: categoryId,
      topic: cleanTopic,
      minutes: parsedMinutes && parsedMinutes > 0 ? parsedMinutes : null,
      notes: notes.trim() ? notes.trim() : null,
      log_date: logDate || getLocalDateString(),
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-[2px] sm:items-center sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-log-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-8 sm:p-6 shadow-[var(--shadow-md)]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id="quick-log-title" className="font-serif-display text-xl font-medium">
            {editingLog ? 'Edit entry' : 'Log work'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category chips */}
        <div className="mb-4">
          <label className="mb-2 block text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Category
          </label>
          <div className="flex flex-wrap gap-1.5">
            {activeCategories.map((cat) => {
              const selected = cat.id === categoryId
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-all',
                    selected
                      ? 'border-[var(--text)] bg-[var(--text)] text-[var(--bg)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]',
                  ].join(' ')}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  {cat.name}
                </button>
              )
            })}
          </div>
        </div>

        {/* Topic */}
        <div className="mb-4">
          <label
            htmlFor="log-topic"
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]"
          >
            What did you work on?
          </label>
          <input
            id="log-topic"
            type="text"
            required
            autoFocus
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Sliding window pattern, Dynamo paper notes…"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-[15px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Quick time chips */}
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="log-minutes"
              className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]"
            >
              Time spent <span className="normal-case font-normal">(optional)</span>
            </label>
            <input
              id="log-minutes"
              type="number"
              min={1}
              max={1440}
              inputMode="numeric"
              value={minutesStr}
              onChange={(e) => setMinutesStr(e.target.value)}
              placeholder="min"
              className="w-20 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-right text-[13px] tabular-nums text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TIME_PRESETS.map((m) => {
              const active = minutesStr === String(m)
              const label = m >= 60 ? (m % 60 === 0 ? `${m / 60}h` : `${m / 60}h`) : `${m}m`
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMinutesStr(active ? '' : String(m))}
                  className={[
                    'rounded-full border px-3 py-1 text-[12px] font-medium tabular-nums transition-colors',
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                  ].join(' ')}
                >
                  {m === 90 ? '1.5h' : label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Optional Date & Notes */}
        <button
          type="button"
          onClick={() => setShowOptional((v) => !v)}
          className="mb-3 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showOptional ? 'rotate-180' : ''}`}
          />
          {showOptional ? 'Hide date & notes' : 'Add notes or change date'}
        </button>

        {showOptional && (
          <div className="mb-5 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
            <div>
              <label
                htmlFor="log-date"
                className="mb-1 block text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]"
              >
                Date
              </label>
              <input
                id="log-date"
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] tabular-nums text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="log-notes"
                className="mb-1 block text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]"
              >
                Notes
              </label>
              <textarea
                id="log-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Key takeaway, link, or what to revisit next…"
                className="w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!topic.trim() || !categoryId}
            className="rounded-full bg-[var(--accent)] px-5 py-2 text-[13px] font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45"
          >
            {editingLog ? 'Save changes' : 'Save entry'}
          </button>
        </div>
      </form>
    </div>
  )
}
