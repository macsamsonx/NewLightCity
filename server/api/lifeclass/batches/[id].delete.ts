import { eq, inArray } from 'drizzle-orm'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import {
  lifeclassBatches,
  lifeclassSessions,
  lifeclassStudents,
  lifeclassAttendance,
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassUpdates,
} from '../../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid batch ID.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const acts = await db
    .select({ id: lifeclassActivities.id })
    .from(lifeclassActivities)
    .where(eq(lifeclassActivities.batchId, id))

  if (acts.length > 0) {
    await db
      .delete(lifeclassActivityRecords)
      .where(inArray(lifeclassActivityRecords.activityId, acts.map((a) => a.id)))
  }

  await db.delete(lifeclassAttendance).where(eq(lifeclassAttendance.batchId, id))
  await db.delete(lifeclassActivities).where(eq(lifeclassActivities.batchId, id))
  await db.delete(lifeclassSessions).where(eq(lifeclassSessions.batchId, id))
  await db.delete(lifeclassStudents).where(eq(lifeclassStudents.batchId, id))
  await db.delete(lifeclassUpdates).where(eq(lifeclassUpdates.batchId, id))
  await db.delete(lifeclassBatches).where(eq(lifeclassBatches.id, id))

  return { ok: true }
})
