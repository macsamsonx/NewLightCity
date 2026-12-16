import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import { lifeclassBatches } from '../../../db/schema'

const patchBatchSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  startDate: z.string().trim().max(20).optional(),
  encounterDate: z.string().trim().max(20).nullable().optional(),
  graduationDate: z.string().trim().max(20).nullable().optional(),
  meetingSchedule: z.string().trim().max(120).optional(),
  coordinatorId: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(['upcoming', 'active', 'completed', 'archived']).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
})

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid batch ID.' })
  }

  const body = await readBody(event)
  const parsed = patchBatchSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  await db.update(lifeclassBatches).set(parsed.data).where(eq(lifeclassBatches.id, id))

  return { ok: true }
})
