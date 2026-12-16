import { eq } from 'drizzle-orm'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import {
  lifeclassStudents,
  lifeclassAttendance,
  lifeclassActivityRecords,
} from '../../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid student ID.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  await db.delete(lifeclassAttendance).where(eq(lifeclassAttendance.studentId, id))
  await db.delete(lifeclassActivityRecords).where(eq(lifeclassActivityRecords.studentId, id))
  await db.delete(lifeclassStudents).where(eq(lifeclassStudents.id, id))

  return { ok: true }
})
