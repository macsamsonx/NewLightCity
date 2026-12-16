import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../../db'
import { adminUsers } from '../../db/schema'
import { verifyPassword } from '../../utils/password'
import { createUserSession } from '../../utils/auth'
import type { AdminRole, AuthUser } from '../../../shared/types/admin'

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = loginSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Email and password are required.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  const normalizedEmail = parsed.data.email.toLowerCase()

  const [userRow] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.email, normalizedEmail))
    .limit(1)

  if (!userRow || !verifyPassword(parsed.data.password, userRow.passwordHash)) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Invalid email or password.',
    })
  }

  if (!userRow.isActive) {
    throw createError({
      statusCode: 403,
      statusMessage: 'This account has been deactivated. Contact System Admin.',
    })
  }

  await db
    .update(adminUsers)
    .set({ lastLoginAt: new Date() })
    .where(eq(adminUsers.id, userRow.id))

  const authUser: AuthUser = {
    id: userRow.id,
    fullName: userRow.fullName,
    email: userRow.email,
    role: userRow.role as AdminRole,
    isActive: userRow.isActive,
  }

  createUserSession(event, authUser)

  return {
    ok: true,
    authenticated: true,
    user: authUser,
  }
})
