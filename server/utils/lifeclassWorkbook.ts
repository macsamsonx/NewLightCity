import type { lifeclassActivities } from '../db/schema'
import type { LifeClassWorkbookPart } from '../../shared/types/admin'

type ActivityRow = typeof lifeclassActivities.$inferSelect

/** Every book day has three parts. Each one is its own activity, so it is graded on its own. */
export const WORKBOOK_PARTS: LifeClassWorkbookPart[] = ['devotion', 'bible', 'prayer']

export const BIBLE_READING_ACTIVITY = 'book_bible_reading'
export const PRAYER_ACTIVITY = 'book_prayer'

/** Find a class's activity for each part of each book day. Extra tasks have no day and are skipped. */
export function findWorkbookActivities(
  activities: ActivityRow[],
): Record<LifeClassWorkbookPart, Map<number, ActivityRow>> {
  const byPart = {
    devotion: new Map<number, ActivityRow>(),
    bible: new Map<number, ActivityRow>(),
    prayer: new Map<number, ActivityRow>(),
  }
  for (const act of activities) {
    if (act.dayNumber === null) continue
    const part =
      act.activityType === BIBLE_READING_ACTIVITY
        ? 'bible'
        : act.activityType === PRAYER_ACTIVITY
          ? 'prayer'
          : 'devotion'
    if (!byPart[part].has(act.dayNumber)) byPart[part].set(act.dayNumber, act)
  }
  return byPart
}

/** A pending record with no score only means someone opened the scores form. */
export function isWorkbookRecorded(
  record: { status: string; score: number | null } | undefined,
): boolean {
  return Boolean(record && (record.status !== 'pending' || record.score !== null))
}
