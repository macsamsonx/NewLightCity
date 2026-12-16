import { asc } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { adminUsers } from '../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])
  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const users = await db
    .select({
      id: adminUsers.id,
      fullName: adminUsers.fullName,
      email: adminUsers.email,
      role: adminUsers.role,
      isActive: adminUsers.isActive,
      lastLoginAt: adminUsers.lastLoginAt,
      createdAt: adminUsers.createdAt,
    })
    .from(adminUsers)
    .orderBy(asc(adminUsers.id))

  return { users }
})
