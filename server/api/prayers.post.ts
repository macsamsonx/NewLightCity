import { z } from 'zod'
import { getDb } from '../db'
import { prayerRequests } from '../db/schema'

const prayerSchema = z.object({
  name: z.string().trim().min(1, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(180).optional().or(z.literal('')),
  requestText: z.string().trim().min(3, 'Please share how we can pray for you.').max(4000),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = prayerSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid prayer request submission.',
    })
  }

  const config = useRuntimeConfig(event)

  try {
    const db = getDb(config.databaseUrl)
    const [result] = await db.insert(prayerRequests).values({
      name: parsed.data.name,
      email: parsed.data.email || null,
      requestText: parsed.data.requestText,
      status: 'new',
    })

    setResponseStatus(event, 201)
    return {
      ok: true,
      id: Number(result.insertId),
      message: 'Thank you. Our prayer team has received your request and will be praying with you.',
    }
  } catch (err) {
    console.error('[NLC /api/prayers] Insert failed:', (err as Error)?.message)
    throw createError({
      statusCode: 503,
      statusMessage: 'Unable to save prayer request right now. Please check MySQL database configuration.',
    })
  }
})
