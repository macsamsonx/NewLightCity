import { asc, eq, inArray } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import {
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassAttendance,
  lifeclassSessions,
  lifeclassStudents,
} from '../../db/schema'
import type { LifeClassStudentMetrics, LifeClassStudentStanding } from '../../../shared/types/admin'

export function computeStanding(gradePercent: number | null): LifeClassStudentStanding {
  if (gradePercent === null) return 'ungraded'
  if (gradePercent >= 85) return 'excellent'
  if (gradePercent >= 75) return 'passing'
  return 'at_risk'
}

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const query = getQuery(event)
  const batchId = query.batchId ? Number(query.batchId) : null
  const q = typeof query.q === 'string' ? query.q.trim().toLowerCase() : ''
  const gender =
    query.gender === 'male' || query.gender === 'female' ? query.gender : null

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const hasBatch = Boolean(batchId && Number.isInteger(batchId))

  const [rows, sessions, attendanceRows, activities] = await Promise.all([
    hasBatch
      ? db
          .select()
          .from(lifeclassStudents)
          .where(eq(lifeclassStudents.batchId, batchId!))
          .orderBy(asc(lifeclassStudents.fullName))
      : db.select().from(lifeclassStudents).orderBy(asc(lifeclassStudents.fullName)),
    hasBatch
      ? db
          .select()
          .from(lifeclassSessions)
          .where(eq(lifeclassSessions.batchId, batchId!))
      : db.select().from(lifeclassSessions),
    hasBatch
      ? db
          .select()
          .from(lifeclassAttendance)
          .where(eq(lifeclassAttendance.batchId, batchId!))
      : db.select().from(lifeclassAttendance),
    hasBatch
      ? db
          .select()
          .from(lifeclassActivities)
          .where(eq(lifeclassActivities.batchId, batchId!))
      : db.select().from(lifeclassActivities),
  ])

  const activityIds = activities.map((a) => a.id)
  const activityRecords =
    activityIds.length > 0
      ? await db
          .select()
          .from(lifeclassActivityRecords)
          .where(inArray(lifeclassActivityRecords.activityId, activityIds))
      : []

  // Group sessions, held sessions, attendance, activities & records by batch / student
  const sessionsPerBatch = new Map<number, number>()
  for (const s of sessions) {
    sessionsPerBatch.set(s.batchId, (sessionsPerBatch.get(s.batchId) || 0) + 1)
  }

  const heldSessionsPerBatch = new Map<number, Set<number>>()
  const attendanceByStudent = new Map<number, typeof attendanceRows>()
  for (const a of attendanceRows) {
    let held = heldSessionsPerBatch.get(a.batchId)
    if (!held) {
      held = new Set<number>()
      heldSessionsPerBatch.set(a.batchId, held)
    }
    held.add(a.sessionId)

    const list = attendanceByStudent.get(a.studentId) || []
    list.push(a)
    attendanceByStudent.set(a.studentId, list)
  }

  const activitiesByBatch = new Map<number, typeof activities>()
  const activityMap = new Map(activities.map((a) => [a.id, a]))
  for (const act of activities) {
    const list = activitiesByBatch.get(act.batchId) || []
    list.push(act)
    activitiesByBatch.set(act.batchId, list)
  }

  const recordsByStudent = new Map<number, typeof activityRecords>()
  for (const rec of activityRecords) {
    const list = recordsByStudent.get(rec.studentId) || []
    list.push(rec)
    recordsByStudent.set(rec.studentId, list)
  }

  const enriched = rows.map((student) => {
    const totalSessions = sessionsPerBatch.get(student.batchId) || 11
    const sAtt = attendanceByStudent.get(student.id) || []
    const batchHeldCount = heldSessionsPerBatch.get(student.batchId)?.size || 0
    const sessionsHeld = Math.max(batchHeldCount, sAtt.length)

    const sessionsAttended = sAtt.filter(
      (a) => a.status === 'present' || a.status === 'late',
    ).length
    const lateCount = sAtt.filter((a) => a.status === 'late').length
    const absentCount = sAtt.filter((a) => a.status === 'absent').length
    const excusedCount = sAtt.filter((a) => a.status === 'excused').length
    const attendancePercent =
      sessionsHeld > 0 ? Math.round((sessionsAttended / sessionsHeld) * 100) : null

    const batchActs = activitiesByBatch.get(student.batchId) || []
    const sRecs = (recordsByStudent.get(student.id) || []).filter((r) =>
      activityMap.has(r.activityId),
    )

    const activitiesChecked = sRecs.filter((r) => r.status === 'checked').length
    const activitiesSubmitted = sRecs.filter(
      (r) => r.status === 'submitted' || r.status === 'checked',
    ).length

    // Activities-Only Grade: computed strictly from scored/checked activities (never grading attendance)
    let earnedScore = 0
    let maxPossibleScore = 0
    for (const rec of sRecs) {
      const act = activityMap.get(rec.activityId)
      if (!act) continue
      if (rec.score !== null && rec.score !== undefined) {
        earnedScore += rec.score
        maxPossibleScore += act.maxScore
      } else if (rec.status === 'checked') {
        earnedScore += act.maxScore
        maxPossibleScore += act.maxScore
      }
    }

    const gradePercent =
      maxPossibleScore > 0 ? Math.round((earnedScore / maxPossibleScore) * 100) : null

    const metrics: LifeClassStudentMetrics = {
      sessionsAttended,
      sessionsHeld,
      totalSessions,
      lateCount,
      absentCount,
      excusedCount,
      attendancePercent,
      activitiesChecked,
      activitiesSubmitted,
      totalActivities: batchActs.length,
      earnedScore,
      maxPossibleScore,
      gradePercent,
      standing: computeStanding(gradePercent),
    }

    return {
      ...student,
      metrics,
    }
  })

  const counts = {
    total: enriched.length,
    male: enriched.filter((s) => s.gender === 'male').length,
    female: enriched.filter((s) => s.gender === 'female').length,
  }

  const withAttendance = enriched.filter((s) => s.metrics.attendancePercent !== null)
  const withGrade = enriched.filter((s) => s.metrics.gradePercent !== null)

  const summary = {
    avgAttendance:
      withAttendance.length > 0
        ? Math.round(
            withAttendance.reduce((acc, s) => acc + (s.metrics.attendancePercent || 0), 0) /
              withAttendance.length,
          )
        : null,
    avgGrade:
      withGrade.length > 0
        ? Math.round(
            withGrade.reduce((acc, s) => acc + (s.metrics.gradePercent || 0), 0) /
              withGrade.length,
          )
        : null,
    atRiskCount: enriched.filter((s) => s.metrics.standing === 'at_risk').length,
    sessionsHeld: hasBatch ? heldSessionsPerBatch.get(batchId!)?.size || 0 : 0,
    totalSessions: hasBatch ? sessionsPerBatch.get(batchId!) || 11 : 11,
  }

  let filtered = enriched
  if (gender) {
    filtered = filtered.filter((s) => s.gender === gender)
  }
  if (q) {
    filtered = filtered.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        (s.cellLeaderName || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q),
    )
  }

  return { students: filtered, counts, summary }
})
