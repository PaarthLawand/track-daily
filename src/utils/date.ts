import type { StudyLog } from '../types'

/** Returns local calendar date as YYYY-MM-DD (never UTC-shifted). */
export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseLocalDate(dateStr)
  d.setDate(d.getDate() + delta)
  return getLocalDateString(d)
}

export function formatDisplayDate(dateStr: string, todayStr: string = getLocalDateString()): string {
  if (dateStr === todayStr) return 'Today'
  if (dateStr === addDays(todayStr, -1)) return 'Yesterday'
  const d = parseLocalDate(dateStr)
  const sameYear = d.getFullYear() === parseLocalDate(todayStr).getFullYear()
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

export function formatFullDate(date: Date = new Date()): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export function formatMinutes(minutes: number | null): string {
  if (minutes === null || minutes <= 0) return ''
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`
  if (hrs > 0) return `${hrs}h`
  return `${mins}m`
}

export function getDailyCounts(logs: StudyLog[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const log of logs) {
    map.set(log.log_date, (map.get(log.log_date) ?? 0) + 1)
  }
  return map
}

export function calculateStreak(logs: StudyLog[], todayStr: string = getLocalDateString()): number {
  const dates = new Set(logs.map((l) => l.log_date))
  if (dates.size === 0) return 0

  let cursor = dates.has(todayStr) ? todayStr : addDays(todayStr, -1)
  if (!dates.has(cursor)) return 0

  let streak = 0
  while (dates.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function calculateLongestStreak(logs: StudyLog[]): number {
  const uniqueSorted = Array.from(new Set(logs.map((l) => l.log_date))).sort()
  if (uniqueSorted.length === 0) return 0

  let longest = 1
  let current = 1
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (uniqueSorted[i] === addDays(uniqueSorted[i - 1], 1)) {
      current += 1
      if (current > longest) longest = current
    } else {
      current = 1
    }
  }
  return longest
}

export interface HeatmapCell {
  date: string
  count: number
  isFuture: boolean
  isToday: boolean
}

/**
 * Builds a compact week-column grid (Sun -> Sat) ending on the week containing today.
 */
export function buildHeatmapWeeks(
  logs: StudyLog[],
  weeks = 12,
  todayStr: string = getLocalDateString(),
): HeatmapCell[][] {
  const counts = getDailyCounts(logs)
  const today = parseLocalDate(todayStr)
  const todayDow = today.getDay() // 0 = Sun
  const endOfGrid = addDays(todayStr, 6 - todayDow)
  const totalDays = weeks * 7
  const startOfGrid = addDays(endOfGrid, -(totalDays - 1))

  const result: HeatmapCell[][] = []
  let cursor = startOfGrid

  for (let w = 0; w < weeks; w++) {
    const col: HeatmapCell[] = []
    for (let d = 0; d < 7; d++) {
      col.push({
        date: cursor,
        count: counts.get(cursor) ?? 0,
        isFuture: cursor > todayStr,
        isToday: cursor === todayStr,
      })
      cursor = addDays(cursor, 1)
    }
    result.push(col)
  }

  return result
}
