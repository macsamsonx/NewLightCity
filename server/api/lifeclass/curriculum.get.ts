import { asc } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { lifeclassCurriculumDays } from '../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const days = await db
    .select()
    .from(lifeclassCurriculumDays)
    .orderBy(asc(lifeclassCurriculumDays.dayNumber))

  return { days }
})
