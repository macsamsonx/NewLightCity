import { z } from 'zod'
import { getDb } from '../db'
import { connectInquiries } from '../db/schema'

const connectSchema = z.object({
  inquiryType: z.enum(['connect', 'ministry', 'visit']).default('connect'),
  name: z.string().trim().min(1, 'Please enter your name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(180).optional().or(z.literal('')),
  phone: z.string().trim().max(50).optional().or(z.literal('')),
  ministryInterest: z.string().trim().max(120).optional().or(z.literal('')),
  preferredService: z.string().trim().max(120).optional().or(z.literal('')),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
})

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const parsed = connectSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Please check your form details.',
    })
  }

  const config = useRuntimeConfig(event)

  try {
    const db = getDb(config.databaseUrl)
    const [result] = await db.insert(connectInquiries).values({
      inquiryType: parsed.data.inquiryType,
      name: parsed.data.name,
      email: parsed.data.email || null,
      phone: parsed.data.phone || null,
      ministryInterest: parsed.data.ministryInterest || null,
      preferredService: parsed.data.preferredService || null,
      notes: parsed.data.notes || null,
      status: 'new',
    })

    setResponseStatus(event, 201)
    const successMap = {
      visit: 'We cannot wait to welcome you! Our hospitality team has your visit details.',
      ministry: 'Thank you for stepping up to serve! A ministry leader will connect with you soon.',
      connect: 'Welcome to the family! Our team will reach out to help you get connected.',
    } as const

    return {
      ok: true,
      id: Number(result.insertId),
      message: successMap[parsed.data.inquiryType],
    }
  } catch (err) {
    console.error('[NLC /api/connect] Insert failed:', (err as Error)?.message)
    throw createError({
      statusCode: 503,
      statusMessage: 'Unable to save submission right now. Please check MySQL database configuration.',
    })
  }
})
