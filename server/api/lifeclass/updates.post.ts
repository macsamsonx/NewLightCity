import { z } from 'zod'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { lifeclassUpdates } from '../../db/schema'

const createUpdateSchema = z.object({
  batchId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2, 'Title is required.').max(200),
  body: z.string().trim().min(3, 'Message is required.').max(3000),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const body = await readBody(event)
  const parsed = createUpdateSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid update.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [res] = await db.insert(lifeclassUpdates).values({
    batchId: parsed.data.batchId || null,
    authorId: actor.id,
    updateType: actor.role === 'pastor' ? 'pastoral_note' : 'milestone',
    title: parsed.data.title,
    body: parsed.data.body,
  })

  setResponseStatus(event, 201)
  return { ok: true, id: Number(res.insertId) }
})
