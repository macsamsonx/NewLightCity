import { asc, eq } from 'drizzle-orm'
import { requireRoles } from '../../../../utils/auth'
import { getDb } from '../../../../db'
import {
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassStudents,
} from '../../../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const activityId = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(activityId) || activityId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activity ID.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [activity] = await db
    .select()
    .from(lifeclassActivities)
    .where(eq(lifeclassActivities.id, activityId))
    .limit(1)

  if (!activity) {
    throw createError({ statusCode: 404, statusMessage: 'Activity not found.' })
  }

  const [students, records] = await Promise.all([
    db
      .select()
      .from(lifeclassStudents)
      .where(eq(lifeclassStudents.batchId, activity.batchId))
      .orderBy(asc(lifeclassStudents.fullName)),
    db
      .select()
      .from(lifeclassActivityRecords)
      .where(eq(lifeclassActivityRecords.activityId, activityId)),
  ])

  return { activity, students, records }
})
