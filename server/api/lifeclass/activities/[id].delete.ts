import { eq } from 'drizzle-orm'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import { lifeclassActivities, lifeclassActivityRecords } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activity ID.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  await db.delete(lifeclassActivityRecords).where(eq(lifeclassActivityRecords.activityId, id))
  await db.delete(lifeclassActivities).where(eq(lifeclassActivities.id, id))

  return { ok: true }
})
