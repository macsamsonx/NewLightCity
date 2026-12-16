import { eq } from 'drizzle-orm'
import { requireRoles } from '../../../../utils/auth'
import { getDb } from '../../../../db'
import {
  messages,
  serviceSchedules,
  ministries,
  pastors,
  galleryPhotos,
} from '../../../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])
  const resource = getRouterParam(event, 'resource')
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid ID.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  if (resource === 'messages') {
    await db.delete(messages).where(eq(messages.id, id))
  } else if (resource === 'schedules') {
    await db.delete(serviceSchedules).where(eq(serviceSchedules.id, id))
  } else if (resource === 'ministries') {
    await db.delete(ministries).where(eq(ministries.id, id))
  } else if (resource === 'pastors') {
    await db.delete(pastors).where(eq(pastors.id, id))
  } else if (resource === 'gallery') {
    await db.delete(galleryPhotos).where(eq(galleryPhotos.id, id))
  } else {
    throw createError({ statusCode: 404, statusMessage: `Unknown content resource: ${resource}` })
  }

  return { ok: true }
})
