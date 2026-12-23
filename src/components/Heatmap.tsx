import { useState } from 'react'
import type { StudyLog } from '../types'
import { buildHeatmapWeeks, calculateLongestStreak, formatDisplayDate } from '../utils/date'
import { CardSnowCap } from './SnowCap'

interface HeatmapProps {
  logs: StudyLog[]
  weeks?: number
  snowEnabled?: boolean
}

function getLevelColor(count: number): string {
  if (count <= 0) return 'var(--heat-0)'
  if (count === 1) return 'var(--heat-1)'
  if (count === 2) return 'var(--heat-2)'
  return 'var(--heat-3)'
}

export function Heatmap({ logs, weeks = 12, snowEnabled = false }: HeatmapProps) {
  const grid = buildHeatmapWeeks(logs, weeks)
  const [selected, setSelected] = useState<{ date: string; count: number } | null>(null)

  const totalInWindow = grid
    .flat()
    .filter((c) => !c.isFuture)
    .reduce((sum, c) => sum + c.count, 0)

  const activeDays = grid
    .flat()
    .filter((c) => !c.isFuture && c.count > 0).length
  const bestStreak = calculateLongestStreak(logs)

  return (
    <div className="relative rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--shadow-sm)]">
      {snowEnabled && <CardSnowCap />}
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
            Last {weeks} weeks
          </h2>
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {totalInWindow} {totalInWindow === 1 ? 'log' : 'logs'} · {activeDays}{' '}
            {activeDays === 1 ? 'day' : 'days'}
            {bestStreak > 1 ? ` · best ${bestStreak}d` : ''}
          </span>
        </div>
        <div className="min-h-[1rem] text-right text-xs text-[var(--text-secondary)] tabular-nums">
          {selected ? (
            <span>
              <strong className="font-medium text-[var(--text)]">
                {formatDisplayDate(selected.date)}
              </strong>{' '}
              — {selected.count} {selected.count === 1 ? 'entry' : 'entries'}
            </span>
          ) : (
            <span className="text-[var(--text-muted)] hidden sm:inline">Hover or tap a day</span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-[5px] sm:gap-[6px]">
          {grid.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-[5px] sm:gap-[6px]">
              {week.map((cell) => {
                if (cell.isFuture) {
                  return (
                    <div
                      key={cell.date}
                      className="h-[14px] w-[14px] sm:h-[16px] sm:w-[16px] rounded-[4px] opacity-0"
                      aria-hidden="true"
                    />
                  )
                }
                const isSelected = selected?.date === cell.date
                return (
                  <button
                    key={cell.date}
                    type="button"
                    onMouseEnter={() => setSelected({ date: cell.date, count: cell.count })}
                    onFocus={() => setSelected({ date: cell.date, count: cell.count })}
                    onClick={() =>
                      setSelected((prev) =>
                        prev?.date === cell.date ? null : { date: cell.date, count: cell.count },
                      )
                    }
                    aria-label={`${formatDisplayDate(cell.date)}: ${cell.count} entries`}
                    style={{ backgroundColor: getLevelColor(cell.count) }}
                    className={[
                      'h-[14px] w-[14px] sm:h-[16px] sm:w-[16px] rounded-[4px] transition-transform duration-150 focus:outline-none',
                      cell.isToday ? 'ring-1 ring-[var(--text)] ring-offset-1 ring-offset-[var(--surface)]' : '',
                      isSelected ? 'scale-115 ring-1 ring-[var(--accent)] ring-offset-1 ring-offset-[var(--surface)]' : 'hover:scale-110',
                    ].join(' ')}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-end gap-1.5 text-[11px] text-[var(--text-muted)]">
        <span>Less</span>
        {[0, 1, 2, 3].map((lvl) => (
          <span
            key={lvl}
            className="inline-block h-[10px] w-[10px] rounded-[3px]"
            style={{ backgroundColor: getLevelColor(lvl) }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
