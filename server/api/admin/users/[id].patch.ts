import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import { adminUsers } from '../../../db/schema'
import { hashPassword } from '../../../utils/password'

const patchUserSchema = z.object({
  fullName: z.string().trim().min(2).max(140).optional(),
  role: z.enum(['system_admin', 'lifeclass_admin', 'lifeclass_coordinator', 'pastor']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, 'New password must be at least 8 characters.').max(128).optional().or(z.literal('')),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['system_admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid user ID.' })
  }

  const body = await readBody(event)
  const parsed = patchUserSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid update payload.',
    })
  }

  if (id === actor.id) {
    if (parsed.data.isActive === false) {
      throw createError({ statusCode: 400, statusMessage: 'You cannot deactivate your own account.' })
    }
    if (parsed.data.role && parsed.data.role !== 'system_admin') {
      throw createError({ statusCode: 400, statusMessage: 'You cannot remove your own System Admin role.' })
    }
  }

  const updates: Record<string, unknown> = {}
  if (parsed.data.fullName !== undefined) updates.fullName = parsed.data.fullName
  if (parsed.data.role !== undefined) updates.role = parsed.data.role
  if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive
  if (parsed.data.password && parsed.data.password.length >= 8) {
    updates.passwordHash = hashPassword(parsed.data.password)
  }

  if (Object.keys(updates).length === 0) {
    return { ok: true }
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  await db.update(adminUsers).set(updates).where(eq(adminUsers.id, id))

  return { ok: true }
})
