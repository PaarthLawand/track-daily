import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Filter, Pencil, Search, Trash2, X } from 'lucide-react'
import type { Category, DateFilterPreset, StudyLog } from '../types'
import { addDays, formatDisplayDate, formatMinutes, getLocalDateString } from '../utils/date'

interface HistoryViewProps {
  logs: StudyLog[]
  categories: Category[]
  onEditLog: (log: StudyLog) => void
  onDeleteLog: (log: StudyLog) => void
}

const DATE_PRESETS: { id: DateFilterPreset; label: string }[] = [
  { id: 'all', label: 'All time' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'custom', label: 'Range' },
]

export function HistoryView({ logs, categories, onEditLog, onDeleteLog }: HistoryViewProps) {
  const [query, setQuery] = useState('')
  const [preset, setPreset] = useState<DateFilterPreset>('all')
  const [fromDate, setFromDate] = useState(addDays(getLocalDateString(), -30))
  const [toDate, setToDate] = useState(getLocalDateString())
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>([])
  const [catDropdownOpen, setCatDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement | null>(null)

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => Number(a.is_archived) - Number(b.is_archived) || a.sort_order - b.sort_order),
    [categories],
  )

  // Close category dropdown on outside click or Escape
  useEffect(() => {
    if (!catDropdownOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCatDropdownOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCatDropdownOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [catDropdownOpen])

  const toggleCategory = (id: string) => {
    setSelectedCatIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const categoryButtonLabel = useMemo(() => {
    if (selectedCatIds.length === 0) return 'Categories'
    if (selectedCatIds.length === 1) {
      return catMap.get(selectedCatIds[0])?.name ?? '1 category'
    }
    return `${selectedCatIds.length} categories`
  }, [selectedCatIds, catMap])

  const hasFilters = Boolean(query) || preset !== 'all' || selectedCatIds.length > 0

  const filtered = useMemo(() => {
    const today = getLocalDateString()
    const q = query.trim().toLowerCase()
    const catSet = selectedCatIds.length > 0 ? new Set(selectedCatIds) : null

    return logs
      .filter((log) => {
        if (catSet && !catSet.has(log.category_id)) return false
        if (preset === '7d' && log.log_date < addDays(today, -6)) return false
        if (preset === '30d' && log.log_date < addDays(today, -29)) return false
        if (preset === 'custom') {
          if (fromDate && log.log_date < fromDate) return false
          if (toDate && log.log_date > toDate) return false
        }
        if (q) {
          const catName = catMap.get(log.category_id)?.name.toLowerCase() ?? ''
          const hay = `${log.topic} ${log.notes ?? ''} ${catName}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .sort((a, b) => (a.log_date === b.log_date ? b.created_at.localeCompare(a.created_at) : b.log_date.localeCompare(a.log_date)))
  }, [logs, query, preset, fromDate, toDate, selectedCatIds, catMap])

  const grouped = useMemo(() => {
    const map = new Map<string, StudyLog[]>()
    for (const log of filtered) {
      const list = map.get(log.category_id) ?? []
      list.push(log)
      map.set(log.category_id, list)
    }

    return Array.from(map.entries())
      .map(([catId, items]) => ({
        category: catMap.get(catId) ?? {
          id: catId,
          name: 'Other',
          color: '#768094',
          sort_order: 999,
          is_archived: true,
        },
        items,
        totalMinutes: items.reduce((s, i) => s + (i.minutes ?? 0), 0),
      }))
      .sort((a, b) => a.category.sort_order - b.category.sort_order)
  }, [filtered, catMap])

  const totalMinutes = filtered.reduce((s, l) => s + (l.minutes ?? 0), 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-serif-display text-[30px] sm:text-[34px] leading-tight tracking-[-0.02em]">
          History
        </h1>
        <p className="text-xs text-[var(--text-secondary)] tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
          {totalMinutes > 0 ? ` · ${formatMinutes(totalMinutes)}` : ''}
        </p>
      </div>

      {/* Search & filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics, notes, or categories…"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-9 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none shadow-[var(--shadow-sm)]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_PRESETS.map((p) => {
            const active = preset === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={[
                  'rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
                  active
                    ? 'border-[var(--text)] bg-[var(--text)] text-[var(--bg)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                ].join(' ')}
              >
                {p.label}
              </button>
            )
          })}

          {/* Multi-select Category Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setCatDropdownOpen((v) => !v)}
              aria-expanded={catDropdownOpen}
              aria-haspopup="listbox"
              className={[
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
                selectedCatIds.length > 0
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
              ].join(' ')}
            >
              <Filter className="h-3 w-3" strokeWidth={2.1} />
              <span>{categoryButtonLabel}</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${catDropdownOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {catDropdownOpen && (
              <div
                role="listbox"
                aria-multiselectable="true"
                className="animate-fade-in absolute left-0 sm:right-0 sm:left-auto top-full z-20 mt-2 w-60 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-md)]"
              >
                <div className="flex items-center justify-between px-2.5 py-1.5">
                  <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    Filter categories
                  </span>
                  {selectedCatIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedCatIds([])}
                      className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto space-y-0.5">
                  {sortedCategories.map((cat) => {
                    const checked = selectedCatIds.includes(cat.id)
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="option"
                        aria-selected={checked}
                        onClick={() => toggleCategory(cat.id)}
                        className={[
                          'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition-colors',
                          checked
                            ? 'bg-[var(--accent-soft)] text-[var(--text)] font-medium'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
                        ].join(' ')}
                      >
                        <span
                          className={[
                            'flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                            checked
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg)]',
                          ].join(' ')}
                        >
                          {checked && <Check className="h-3 w-3" strokeWidth={2.6} />}
                        </span>
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="flex-1 truncate">{cat.name}</span>
                        {cat.is_archived && (
                          <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                            Arch.
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Active category chip strip when filtering */}
        {selectedCatIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedCatIds.map((id) => {
              const cat = catMap.get(id)
              if (!cat) return null
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => toggleCategory(id)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  {cat.name}
                  <X className="h-3 w-3 opacity-60" />
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => setSelectedCatIds([])}
              className="px-1.5 text-[12px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Clear all
            </button>
          </div>
        )}

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              From
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs tabular-nums text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              To
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-xs tabular-nums text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              />
            </label>
          </div>
        )}
      </div>

      {/* Grouped entries */}
      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/60 px-6 py-12 text-center">
          <p className="font-serif-display text-xl text-[var(--text)]">No matching entries</p>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            {hasFilters
              ? 'Try widening your date filter, clearing categories, or adjusting the search.'
              : 'Your logged sessions will appear here grouped by category.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setPreset('all')
                setSelectedCatIds([])
              }}
              className="mt-4 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-1.5 text-[13px] font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ category, items, totalMinutes: catMinutes }) => (
            <section key={category.id} className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[var(--text)]">
                    {category.name}
                  </h2>
                  {category.is_archived && (
                    <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                      Archived
                    </span>
                  )}
                </div>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {items.length} {items.length === 1 ? 'log' : 'logs'}
                  {catMinutes > 0 ? ` · ${formatMinutes(catMinutes)}` : ''}
                </span>
              </div>

              <ul
                data-snow-surface="card"
                className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]"
              >
                {items.map((log) => (
                  <li
                    key={log.id}
                    className="group flex items-start gap-3 px-4 py-3 sm:px-5 transition-colors hover:bg-[var(--surface-hover)] first:rounded-t-2xl last:rounded-b-2xl"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className="text-[14px] font-medium text-[var(--text)]">{log.topic}</p>
                        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums shrink-0">
                          {log.minutes ? <span>{formatMinutes(log.minutes)}</span> : null}
                          <span>·</span>
                          <span>{formatDisplayDate(log.log_date)}</span>
                        </div>
                      </div>
                      {log.notes && (
                        <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                          {log.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onEditLog(log)}
                        aria-label={`Edit ${log.topic}`}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLog(log)}
                        aria-label={`Delete ${log.topic}`}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
