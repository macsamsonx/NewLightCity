import { asc, eq, inArray } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import {
  adminUsers,
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassStudents,
} from '../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const query = getQuery(event)
  const batchId = Number(query.batchId)

  if (!Number.isInteger(batchId) || batchId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Valid batchId query parameter is required.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [acts, students, users] = await Promise.all([
    db
      .select()
      .from(lifeclassActivities)
      .where(eq(lifeclassActivities.batchId, batchId))
      .orderBy(asc(lifeclassActivities.weekNumber), asc(lifeclassActivities.dayNumber), asc(lifeclassActivities.id)),
    db
      .select({ id: lifeclassStudents.id })
      .from(lifeclassStudents)
      .where(eq(lifeclassStudents.batchId, batchId)),
    db.select({ id: adminUsers.id, fullName: adminUsers.fullName }).from(adminUsers),
  ])

  const records =
    acts.length > 0
      ? await db
          .select()
          .from(lifeclassActivityRecords)
          .where(inArray(lifeclassActivityRecords.activityId, acts.map((a) => a.id)))
      : []

  const userMap = new Map(users.map((u) => [u.id, u.fullName]))

  return {
    activities: acts.map((a) => {
      const aRecs = records.filter((r) => r.activityId === a.id)
      return {
        ...a,
        createdByName: a.createdBy ? userMap.get(a.createdBy) || null : null,
        checkedCount: aRecs.filter((r) => r.status === 'checked').length,
        submittedCount: aRecs.filter((r) => r.status === 'submitted').length,
        totalStudents: students.length,
      }
    }),
  }
})
