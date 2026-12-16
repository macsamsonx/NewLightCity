import { asc, eq } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import {
  lifeclassSessions,
  lifeclassStudents,
  lifeclassAttendance,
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

  const [sessions, students, records] = await Promise.all([
    db
      .select()
      .from(lifeclassSessions)
      .where(eq(lifeclassSessions.batchId, batchId))
      .orderBy(asc(lifeclassSessions.sessionNumber)),
    db
      .select()
      .from(lifeclassStudents)
      .where(eq(lifeclassStudents.batchId, batchId))
      .orderBy(asc(lifeclassStudents.fullName)),
    db
      .select()
      .from(lifeclassAttendance)
      .where(eq(lifeclassAttendance.batchId, batchId)),
  ])

  return { sessions, students, records }
})
