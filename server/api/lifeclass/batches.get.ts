import { asc, desc, inArray } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import {
  adminUsers,
  lifeclassAttendance,
  lifeclassBatches,
  lifeclassSessions,
  lifeclassStudents,
} from '../../db/schema'
import type { LifeClassBatchSession } from '../../../shared/types/admin'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [batches, students, coordinators, sessions, recordedSessions] = await Promise.all([
    db.select().from(lifeclassBatches).orderBy(desc(lifeclassBatches.id)),
    db.select({ id: lifeclassStudents.id, batchId: lifeclassStudents.batchId }).from(lifeclassStudents),
    db
      .select({
        id: adminUsers.id,
        fullName: adminUsers.fullName,
        email: adminUsers.email,
        role: adminUsers.role,
      })
      .from(adminUsers)
      .where(inArray(adminUsers.role, ['lifeclass_coordinator', 'lifeclass_admin'])),
    db.select().from(lifeclassSessions).orderBy(asc(lifeclassSessions.sessionNumber)),
    db.selectDistinct({ sessionId: lifeclassAttendance.sessionId }).from(lifeclassAttendance),
  ])

  const coordMap = new Map(coordinators.map((c) => [c.id, c.fullName]))
  const countMap = new Map<number, number>()
  for (const s of students) {
    countMap.set(s.batchId, (countMap.get(s.batchId) || 0) + 1)
  }

  const recordedIds = new Set(recordedSessions.map((r) => r.sessionId))
  const sessionsByBatch = new Map<number, LifeClassBatchSession[]>()
  for (const s of sessions) {
    const list = sessionsByBatch.get(s.batchId) || []
    list.push({
      id: s.id,
      sessionNumber: s.sessionNumber,
      sessionType: s.sessionType as LifeClassBatchSession['sessionType'],
      weekNumber: s.weekNumber,
      title: s.title,
      sessionDate: s.sessionDate,
      hasAttendance: recordedIds.has(s.id),
    })
    sessionsByBatch.set(s.batchId, list)
  }

  return {
    batches: batches.map((b) => ({
      ...b,
      coordinatorName: b.coordinatorId ? coordMap.get(b.coordinatorId) || null : null,
      studentCount: countMap.get(b.id) || 0,
      sessions: sessionsByBatch.get(b.id) || [],
    })),
    coordinators,
  }
})
