import { desc } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import {
  adminUsers,
  lifeclassBatches,
  lifeclassStudents,
  lifeclassAttendance,
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassUpdates,
} from '../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [
    batches,
    students,
    attendanceRows,
    activities,
    activityRecords,
    updates,
    users,
  ] = await Promise.all([
    db.select().from(lifeclassBatches).orderBy(desc(lifeclassBatches.id)),
    db.select().from(lifeclassStudents),
    db.select().from(lifeclassAttendance),
    db.select().from(lifeclassActivities),
    db.select().from(lifeclassActivityRecords),
    db.select().from(lifeclassUpdates).orderBy(desc(lifeclassUpdates.createdAt), desc(lifeclassUpdates.id)).limit(30),
    db.select({ id: adminUsers.id, fullName: adminUsers.fullName, role: adminUsers.role }).from(adminUsers),
  ])

  const userMap = new Map(users.map((u) => [u.id, u]))
  const batchMap = new Map(batches.map((b) => [b.id, b]))

  const presentOrLate = attendanceRows.filter((a) => a.status === 'present' || a.status === 'late').length
  const overallAttendanceRate =
    attendanceRows.length > 0 ? Math.round((presentOrLate / attendanceRows.length) * 100) : 0

  // Expected total activity records = sum over each activity of student count in that activity's batch
  const studentsByBatch = new Map<number, typeof students>()
  for (const s of students) {
    const arr = studentsByBatch.get(s.batchId) || []
    arr.push(s)
    studentsByBatch.set(s.batchId, arr)
  }

  let totalExpectedChecks = 0
  for (const act of activities) {
    totalExpectedChecks += (studentsByBatch.get(act.batchId) || []).length
  }
  const checkedRecords = activityRecords.filter((r) => r.status === 'checked').length
  const activityCompletionRate =
    totalExpectedChecks > 0 ? Math.round((checkedRecords / totalExpectedChecks) * 100) : 0

  const enrichedBatches = batches.map((b) => {
    const bStudents = studentsByBatch.get(b.id) || []
    const bAtt = attendanceRows.filter((a) => a.batchId === b.id)
    const bPresent = bAtt.filter((a) => a.status === 'present' || a.status === 'late').length
    const coord = b.coordinatorId ? userMap.get(b.coordinatorId) : null
    return {
      ...b,
      coordinatorName: coord?.fullName || null,
      studentCount: bStudents.length,
      encounterCount: bStudents.filter((s) => s.encounterAttended).length,
      baptismReadyCount: bStudents.filter((s) => s.baptismReady || s.baptized).length,
      attendanceRate: bAtt.length > 0 ? Math.round((bPresent / bAtt.length) * 100) : 0,
      attendanceRecordedCount: bAtt.length,
    }
  })

  const recentUpdates = updates.map((u) => {
    const author = u.authorId ? userMap.get(u.authorId) : null
    const batch = u.batchId ? batchMap.get(u.batchId) : null
    return {
      ...u,
      batchName: batch?.name || null,
      authorName: author?.fullName || 'System',
      authorRole: author?.role || null,
    }
  })

  // Compute actionable pastoral care / follow-up items per active student
  const activityMap = new Map(activities.map((a) => [a.id, a]))
  const attentionItems = students
    .filter((s) => s.status !== 'dropped' && s.status !== 'graduated')
    .map((s) => {
      const sAtt = attendanceRows.filter((a) => a.studentId === s.id)
      const absentCount = sAtt.filter((a) => a.status === 'absent').length

      const sRecs = activityRecords.filter(
        (r) => r.studentId === s.id && activityMap.has(r.activityId),
      )
      let earned = 0
      let maxPts = 0
      for (const r of sRecs) {
        const act = activityMap.get(r.activityId)
        if (!act) continue
        if (r.score !== null && r.score !== undefined) {
          earned += r.score
          maxPts += act.maxScore
        } else if (r.status === 'checked') {
          earned += act.maxScore
          maxPts += act.maxScore
        }
      }
      const gradePercent = maxPts > 0 ? Math.round((earned / maxPts) * 100) : null

      const reasons: string[] = []
      if (!s.bookReceived) reasons.push('Needs 63-Day Book')
      if (absentCount >= 2) reasons.push(`Missed ${absentCount} classes`)
      if (gradePercent !== null && gradePercent < 75) {
        reasons.push(`Workbook score ${gradePercent}% (needs help)`)
      }

      return {
        studentId: s.id,
        batchId: s.batchId,
        studentName: s.fullName,
        studentCode: s.studentCode,
        cellLeaderName: s.cellLeaderName,
        reasons,
        gradePercent,
        absentCount,
        bookReceived: s.bookReceived,
      }
    })
    .filter((item) => item.reasons.length > 0)

  return {
    summary: {
      totalBatches: batches.length,
      activeBatches: batches.filter((b) => b.status === 'active').length,
      totalStudents: students.length,
      encounterAttended: students.filter((s) => s.encounterAttended).length,
      baptismReady: students.filter((s) => s.baptismReady).length,
      baptizedCount: students.filter((s) => s.baptized).length,
      overallAttendanceRate,
      totalActivities: activities.length,
      activityCompletionRate,
    },
    batches: enrichedBatches,
    recentUpdates,
    attentionItems,
  }
})
