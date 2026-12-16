import { eq } from 'drizzle-orm'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import { adminUsers } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['system_admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid user ID.' })
  }

  if (id === actor.id) {
    throw createError({ statusCode: 400, statusMessage: 'You cannot delete your own active account.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  await db.delete(adminUsers).where(eq(adminUsers.id, id))

  return { ok: true }
})
