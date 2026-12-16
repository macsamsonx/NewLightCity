import { and, asc, eq, inArray } from 'drizzle-orm'
import { requireRoles } from '../../../../utils/auth'
import { getDb } from '../../../../db'
import {
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassAttendance,
  lifeclassSessions,
  lifeclassStudents,
} from '../../../../db/schema'
import type {
  LifeClassActivity,
  LifeClassActivityRecordStatus,
  LifeClassAttendanceStatus,
  LifeClassStudentMetrics,
  LifeClassStudentStanding,
} from '../../../../../shared/types/admin'

function computeStanding(gradePercent: number | null): LifeClassStudentStanding {
  if (gradePercent === null) return 'ungraded'
  if (gradePercent >= 85) return 'excellent'
  if (gradePercent >= 75) return 'passing'
  return 'at_risk'
}

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid student ID.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [student] = await db
    .select()
    .from(lifeclassStudents)
    .where(eq(lifeclassStudents.id, id))
    .limit(1)

  if (!student) {
    throw createError({ statusCode: 404, statusMessage: 'Student not found.' })
  }

  const [sessions, batchAttendance, activities] = await Promise.all([
    db
      .select()
      .from(lifeclassSessions)
      .where(eq(lifeclassSessions.batchId, student.batchId))
      .orderBy(asc(lifeclassSessions.sessionNumber)),
    db
      .select()
      .from(lifeclassAttendance)
      .where(eq(lifeclassAttendance.batchId, student.batchId)),
    db
      .select()
      .from(lifeclassActivities)
      .where(eq(lifeclassActivities.batchId, student.batchId))
      .orderBy(
        asc(lifeclassActivities.weekNumber),
        asc(lifeclassActivities.dayNumber),
        asc(lifeclassActivities.id),
      ),
  ])

  const activityIds = activities.map((a) => a.id)
  const studentActivityRecords =
    activityIds.length > 0
      ? await db
          .select()
          .from(lifeclassActivityRecords)
          .where(
            and(
              eq(lifeclassActivityRecords.studentId, student.id),
              inArray(lifeclassActivityRecords.activityId, activityIds),
            ),
          )
      : []

  const heldSessionIds = new Set(batchAttendance.map((a) => a.sessionId))
  const studentAttList = batchAttendance.filter((a) => a.studentId === student.id)
  const studentAttMap = new Map(studentAttList.map((a) => [a.sessionId, a]))
  const recMap = new Map(studentActivityRecords.map((r) => [r.activityId, r]))

  const sessionsHeld = Math.max(heldSessionIds.size, studentAttList.length)
  const sessionsAttended = studentAttList.filter(
    (a) => a.status === 'present' || a.status === 'late',
  ).length
  const lateCount = studentAttList.filter((a) => a.status === 'late').length
  const absentCount = studentAttList.filter((a) => a.status === 'absent').length
  const excusedCount = studentAttList.filter((a) => a.status === 'excused').length
  const attendancePercent =
    sessionsHeld > 0 ? Math.round((sessionsAttended / sessionsHeld) * 100) : null

  let earnedScore = 0
  let maxPossibleScore = 0
  let activitiesChecked = 0
  let activitiesSubmitted = 0

  const activityEntries = activities.map((act) => {
    const rec = recMap.get(act.id)
    const status = (rec?.status || 'pending') as LifeClassActivityRecordStatus
    if (status === 'checked') activitiesChecked += 1
    if (status === 'submitted' || status === 'checked') activitiesSubmitted += 1

    if (rec && rec.score !== null && rec.score !== undefined) {
      earnedScore += rec.score
      maxPossibleScore += act.maxScore
    } else if (status === 'checked') {
      earnedScore += act.maxScore
      maxPossibleScore += act.maxScore
    }

    return {
      activityId: act.id,
      weekNumber: act.weekNumber,
      dayNumber: act.dayNumber,
      activityType: act.activityType as LifeClassActivity['activityType'],
      title: act.title,
      maxScore: act.maxScore,
      dueDate: act.dueDate,
      status,
      score: rec?.score ?? null,
      answerText: rec?.answerText ?? null,
      remarks: rec?.remarks ?? null,
    }
  })

  const gradePercent =
    maxPossibleScore > 0 ? Math.round((earnedScore / maxPossibleScore) * 100) : null

  const metrics: LifeClassStudentMetrics = {
    sessionsAttended,
    sessionsHeld,
    totalSessions: sessions.length || 11,
    lateCount,
    absentCount,
    excusedCount,
    attendancePercent,
    activitiesChecked,
    activitiesSubmitted,
    totalActivities: activities.length,
    earnedScore,
    maxPossibleScore,
    gradePercent,
    standing: computeStanding(gradePercent),
  }

  const sessionEntries = sessions.map((s) => {
    const att = studentAttMap.get(s.id)
    return {
      sessionId: s.id,
      sessionNumber: s.sessionNumber,
      sessionType: s.sessionType as 'weekly_class' | 'encounter' | 'graduation',
      weekNumber: s.weekNumber,
      title: s.title,
      sessionDate: s.sessionDate,
      status: (att?.status || null) as LifeClassAttendanceStatus | null,
      remarks: att?.remarks || null,
    }
  })

  return {
    student,
    metrics,
    sessions: sessionEntries,
    activities: activityEntries,
  }
})
