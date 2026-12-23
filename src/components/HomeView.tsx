import { Flame, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import type { Category, StudyLog } from '../types'
import { calculateStreak, formatFullDate, formatMinutes, getLocalDateString } from '../utils/date'
import { Heatmap } from './Heatmap'
import { ButtonSnowCap } from './SnowCap'

interface HomeViewProps {
  greeting: string
  logs: StudyLog[]
  categories: Category[]
  snowEnabled?: boolean
  onOpenLog: () => void
  onOpenWhy: () => void
  onEditLog: (log: StudyLog) => void
  onDeleteLog: (log: StudyLog) => void
}

export function HomeView({
  greeting,
  logs,
  categories,
  snowEnabled = false,
  onOpenLog,
  onOpenWhy,
  onEditLog,
  onDeleteLog,
}: HomeViewProps) {
  const todayStr = getLocalDateString()
  const todayLogs = logs.filter((l) => l.log_date === todayStr)
  const streak = calculateStreak(logs, todayStr)
  const todayMinutes = todayLogs.reduce((sum, l) => sum + (l.minutes ?? 0), 0)
  const catMap = new Map(categories.map((c) => [c.id, c]))

  return (
    <div className="space-y-7 sm:space-y-8">
      {/* Greeting & primary actions */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
              {formatFullDate()}
            </p>
            <h1 className="font-serif-display text-[32px] sm:text-[40px] leading-[1.12] tracking-[-0.02em] text-[var(--text)]">
              {greeting}
            </h1>
          </div>

          {/* Streak pill */}
          <div
            className={[
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium tabular-nums',
              streak > 0
                ? 'border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]',
            ].join(' ')}
            title="Consecutive days with at least one logged entry"
          >
            <Flame className="h-3.5 w-3.5" strokeWidth={2.2} />
            {streak} {streak === 1 ? 'day' : 'days'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenLog}
            className="relative inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-[14px] font-medium text-[var(--accent-contrast)] shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            {snowEnabled && <ButtonSnowCap />}
            <Plus className="h-4 w-4" strokeWidth={2.3} />
            Log work
          </button>

          <button
            type="button"
            onClick={onOpenWhy}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-[14px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={2} />
            Remind Me Why
          </button>

          <span className="hidden sm:inline-block ml-1 text-xs text-[var(--text-muted)]">
            Tip: press <kbd className="rounded border border-[var(--border-strong)] bg-[var(--surface)] px-1.5 py-0.5 font-sans text-[11px]">N</kbd> to log
          </span>
        </div>
      </section>

      {/* Mini heatmap */}
      <section>
        <Heatmap logs={logs} weeks={12} snowEnabled={snowEnabled} />
      </section>

      {/* Today's entries */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between border-b border-[var(--border)] pb-2">
          <h2 className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
            Today&apos;s log
          </h2>
          {todayLogs.length > 0 && (
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              {todayLogs.length} {todayLogs.length === 1 ? 'entry' : 'entries'}
              {todayMinutes > 0 ? ` · ${formatMinutes(todayMinutes)}` : ''}
            </p>
          )}
        </div>

        {todayLogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/60 px-6 py-10 text-center">
            <p className="font-serif-display text-xl text-[var(--text)]">
              Nothing logged yet today.
            </p>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Even fifteen quiet minutes counts. Write down one thing you studied.
            </p>
            <button
              type="button"
              onClick={onOpenLog}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[var(--text)] px-4 py-2 text-[13px] font-medium text-[var(--bg)] transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              Log your first entry
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
            {todayLogs.map((log) => {
              const cat = catMap.get(log.category_id)
              return (
                <li
                  key={log.id}
                  className="group flex items-start gap-3 px-4 py-3.5 sm:px-5 transition-colors hover:bg-[var(--surface-hover)] first:rounded-t-2xl last:rounded-b-2xl"
                >
                  <span
                    className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat?.color ?? '#857D70' }}
                    title={cat?.name ?? 'Category'}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                      <p className="text-[15px] font-medium leading-snug text-[var(--text)]">
                        {log.topic}
                      </p>
                      {log.minutes ? (
                        <span className="shrink-0 text-xs font-medium text-[var(--text-secondary)] tabular-nums">
                          {formatMinutes(log.minutes)}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span>{cat?.name ?? 'Removed category'}</span>
                      {cat?.is_archived && (
                        <span className="rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider">
                          Archived
                        </span>
                      )}
                    </div>
                    {log.notes && (
                      <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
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
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
