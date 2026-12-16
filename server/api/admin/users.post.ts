import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { adminUsers } from '../../db/schema'
import { hashPassword } from '../../utils/password'

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(140),
  email: z.string().trim().email('Valid email is required.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  role: z.enum(['system_admin', 'lifeclass_admin', 'lifeclass_coordinator', 'pastor']),
})

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])
  const body = await readBody(event)
  const parsed = createUserSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid user data.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  const normalizedEmail = parsed.data.email.toLowerCase()

  const existing = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.email, normalizedEmail))
    .limit(1)

  if (existing.length > 0) {
    throw createError({
      statusCode: 409,
      statusMessage: 'A staff account with this email already exists.',
    })
  }

  const [res] = await db.insert(adminUsers).values({
    fullName: parsed.data.fullName,
    email: normalizedEmail,
    passwordHash: hashPassword(parsed.data.password),
    role: parsed.data.role,
    isActive: true,
  })

  setResponseStatus(event, 201)
  return {
    ok: true,
    id: Number(res.insertId),
  }
})
