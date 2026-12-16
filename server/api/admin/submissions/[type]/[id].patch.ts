import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../../utils/auth'
import { getDb } from '../../../../db'
import { prayerRequests, connectInquiries } from '../../../../db/schema'

const patchSchema = z.object({
  status: z.enum(['new', 'prayed', 'contacted', 'archived']),
})

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])

  const type = getRouterParam(event, 'type')
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid record ID.' })
  }

  const body = await readBody(event)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid status value.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  if (type === 'prayers') {
    await db.update(prayerRequests).set({ status: parsed.data.status }).where(eq(prayerRequests.id, id))
  } else if (type === 'inquiries') {
    await db.update(connectInquiries).set({ status: parsed.data.status }).where(eq(connectInquiries.id, id))
  } else {
    throw createError({ statusCode: 400, statusMessage: 'Invalid submission type.' })
  }

  return { ok: true }
})
