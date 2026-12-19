import { asc, eq, inArray } from 'drizzle-orm'
import { requireRoles } from '../../../../utils/auth'
import {
  WORKBOOK_PARTS,
  findWorkbookActivities,
  isWorkbookRecorded,
} from '../../../../utils/lifeclassWorkbook'
import { getDb } from '../../../../db'
import {
  adminUsers,
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassCurriculumDays,
  lifeclassStudents,
} from '../../../../db/schema'
import type {
  LifeClassActivity,
  LifeClassActivityRecordStatus,
  LifeClassStudent,
  LifeClassWeekChecksPayload,
  LifeClassWeekDayCheck,
  LifeClassWeekSummary,
  LifeClassWorkbookPart,
} from '../../../../../shared/types/admin'

export default defineEventHandler(async (event): Promise<LifeClassWeekChecksPayload> => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])

  const weekNumber = Number(getRouterParam(event, 'week'))
  const query = getQuery(event)
  const batchId = Number(query.batchId)

  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 9) {
    throw createError({ statusCode: 400, statusMessage: 'Week must be between 1 and 9.' })
  }
  if (!Number.isInteger(batchId) || batchId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Valid batchId query parameter is required.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [allDays, students, activities, users] = await Promise.all([
    db.select().from(lifeclassCurriculumDays).orderBy(asc(lifeclassCurriculumDays.dayNumber)),
    db
      .select()
      .from(lifeclassStudents)
      .where(eq(lifeclassStudents.batchId, batchId))
      .orderBy(asc(lifeclassStudents.fullName)),
    db
      .select()
      .from(lifeclassActivities)
      .where(eq(lifeclassActivities.batchId, batchId))
      .orderBy(
        asc(lifeclassActivities.weekNumber),
        asc(lifeclassActivities.dayNumber),
        asc(lifeclassActivities.id),
      ),
    db.select({ id: adminUsers.id, fullName: adminUsers.fullName }).from(adminUsers),
  ])

  const activityIds = activities.map((a) => a.id)
  const records =
    activityIds.length > 0
      ? await db
          .select()
          .from(lifeclassActivityRecords)
          .where(inArray(lifeclassActivityRecords.activityId, activityIds))
      : []

  const userMap = new Map(users.map((u) => [u.id, u.fullName]))

  const bookActivities = findWorkbookActivities(activities)

  // Index records by `${activityId}:${studentId}`
  const recordMap = new Map<string, (typeof records)[number]>()
  for (const r of records) {
    recordMap.set(`${r.activityId}:${r.studentId}`, r)
  }

  function findRecord(part: LifeClassWorkbookPart, dayNumber: number, studentId: number) {
    const act = bookActivities[part].get(dayNumber)
    return act ? recordMap.get(`${act.id}:${studentId}`) : undefined
  }

  // A week saved before Bible Reading and Prayer existed has all its devotions recorded and
  // nothing for the other parts. Those parts stay out of the grade until a box is ticked.
  function findUncountedParts(weekDays: typeof allDays, studentId: number): LifeClassWorkbookPart[] {
    const isRecorded = (part: LifeClassWorkbookPart) => (d: (typeof allDays)[number]) =>
      isWorkbookRecorded(findRecord(part, d.dayNumber, studentId))
    if (weekDays.length === 0 || !weekDays.every(isRecorded('devotion'))) return []
    return WORKBOOK_PARTS.filter((part) => !weekDays.some(isRecorded(part)))
  }

  // Group curriculum days by week 1..9
  const daysByWeek = new Map<number, typeof allDays>()
  for (const d of allDays) {
    const arr = daysByWeek.get(d.weekNumber) || []
    arr.push(d)
    daysByWeek.set(d.weekNumber, arr)
  }

  const weeksSummary: LifeClassWeekSummary[] = []
  for (let w = 1; w <= 9; w += 1) {
    const wDays = daysByWeek.get(w) || []
    const first = wDays[0]
    const last = wDays[wDays.length - 1]
    const savedDaysCount = wDays.filter((d) => bookActivities.devotion.has(d.dayNumber)).length
    let checkedCount = 0
    let possibleCount = 0

    for (const st of students) {
      const uncounted = findUncountedParts(wDays, st.id)
      for (const part of WORKBOOK_PARTS) {
        if (uncounted.includes(part)) continue
        possibleCount += wDays.length
        for (const d of wDays) {
          if (findRecord(part, d.dayNumber, st.id)?.status === 'checked') checkedCount += 1
        }
      }
    }

    const customActivitiesCount = activities.filter(
      (a) => a.weekNumber === w && a.dayNumber === null,
    ).length

    weeksSummary.push({
      weekNumber: w,
      weekTitle: first?.weekTitle || `Week ${w}`,
      phase: (first?.phase || (w <= 4 ? 'pre_encounter' : w === 5 ? 'encounter' : 'post_encounter')) as LifeClassWeekSummary['phase'],
      startDay: first?.dayNumber ?? (w - 1) * 7 + 1,
      endDay: last?.dayNumber ?? w * 7,
      checkedCount,
      possibleCount,
      savedDaysCount,
      customActivitiesCount,
    })
  }

  const selectedWeekDays = daysByWeek.get(weekNumber) || []
  const selectedMeta = weeksSummary.find((w) => w.weekNumber === weekNumber)!

  const days = selectedWeekDays.map((d) => {
    const act = bookActivities.devotion.get(d.dayNumber)
    return {
      dayNumber: d.dayNumber,
      weekNumber: d.weekNumber,
      dayTitle: d.dayTitle,
      rememberLesson: d.rememberLesson,
      bibleReadings: d.bibleReadings,
      liveTheLesson: d.liveTheLesson,
      activityId: act?.id ?? null,
      maxScore: act?.maxScore ?? 10,
    }
  })

  function dayChecks(part: LifeClassWorkbookPart, studentId: number): LifeClassWeekDayCheck[] {
    return selectedWeekDays.map((d) => {
      const rec = findRecord(part, d.dayNumber, studentId)
      const status = (rec?.status || 'pending') as LifeClassActivityRecordStatus
      return {
        dayNumber: d.dayNumber,
        activityId: bookActivities[part].get(d.dayNumber)?.id ?? null,
        status,
        checked: status === 'checked',
        score: rec?.score ?? null,
        answerText: rec?.answerText ?? null,
        remarks: rec?.remarks ?? null,
      }
    })
  }

  const studentRows = students.map((st) => ({
    student: {
      ...st,
      gender: (st.gender === 'male' || st.gender === 'female' ? st.gender : null),
      status: st.status as LifeClassStudent['status'],
      createdAt: st.createdAt instanceof Date ? st.createdAt.toISOString() : String(st.createdAt),
    } as LifeClassStudent,
    days: dayChecks('devotion', st.id),
    bible: dayChecks('bible', st.id),
    prayer: dayChecks('prayer', st.id),
    uncountedParts: findUncountedParts(selectedWeekDays, st.id),
  }))

  const customActivities: LifeClassActivity[] = activities
    .filter((a) => a.weekNumber === weekNumber && a.dayNumber === null)
    .map((a) => {
      const aRecs = records.filter((r) => r.activityId === a.id)
      return {
        ...a,
        activityType: a.activityType as LifeClassActivity['activityType'],
        createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : String(a.createdAt),
        createdByName: a.createdBy ? userMap.get(a.createdBy) || null : null,
        checkedCount: aRecs.filter((r) => r.status === 'checked').length,
        submittedCount: aRecs.filter((r) => r.status === 'submitted').length,
        totalStudents: students.length,
      }
    })

  return {
    week: {
      weekNumber: selectedMeta.weekNumber,
      weekTitle: selectedMeta.weekTitle,
      phase: selectedMeta.phase,
      startDay: selectedMeta.startDay,
      endDay: selectedMeta.endDay,
    },
    weeksSummary,
    days,
    students: studentRows,
    customActivities,
  }
})
