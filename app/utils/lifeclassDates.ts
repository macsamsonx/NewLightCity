import type { LifeClassBatch } from '../../shared/types/admin'

const WEEK_COUNT = 9
const DAY_MS = 24 * 60 * 60 * 1000

/** Today in the viewer's own time zone, as YYYY-MM-DD. */
export function lifeclassTodayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** short: Nov 22 · medium: Nov 22, 2026 · long: Sun, Nov 22, 2026 */
export function formatLifeclassDate(
  iso: string | null | undefined,
  style: 'short' | 'medium' | 'long' = 'medium',
): string {
  if (!iso) return 'Not set'
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(style === 'short' ? {} : { year: 'numeric' }),
    ...(style === 'long' ? { weekday: 'short' } : {}),
    timeZone: 'UTC',
  })
}

/** Sun, Mon, ... or empty when there is no usable date. */
export function lifeclassWeekday(iso: string | null | undefined): string {
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
}

/** Whole days from one date to another. 0 when either is missing or still being typed. */
export function lifeclassDaysBetween(
  from: string | null | undefined,
  to: string | null | undefined,
): number {
  const start = Date.parse(`${from}T00:00:00Z`)
  const end = Date.parse(`${to}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end) || to! < '2000') return 0
  return Math.round((end - start) / DAY_MS)
}

export function lifeclassAddDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

/** Workbook week (1-9) a class is in today: the latest week that has been reached. */
export function lifeclassCurrentWeek(
  batch: Pick<LifeClassBatch, 'startDate' | 'sessions'> | null | undefined,
): number {
  if (!batch) return 1
  const today = lifeclassTodayIso()
  const weeks = (batch.sessions || []).filter((s) => s.weekNumber && s.sessionDate)
  if (weeks.length === 0) {
    const days = lifeclassDaysBetween(batch.startDate, today)
    return Math.min(WEEK_COUNT, Math.max(1, Math.floor(days / 7) + 1))
  }
  let current = 1
  let currentDate = ''
  for (const s of weeks) {
    if (s.sessionDate! <= today && s.sessionDate! >= currentDate) {
      current = s.weekNumber!
      currentDate = s.sessionDate!
    }
  }
  return current
}
