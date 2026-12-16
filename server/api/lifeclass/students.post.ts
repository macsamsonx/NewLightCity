import { z } from 'zod'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { lifeclassStudents, lifeclassUpdates } from '../../db/schema'

const createStudentSchema = z.object({
  batchId: z.coerce.number().int().positive('Please select a LifeClass batch.'),
  fullName: z.string().trim().min(2, 'Student full name is required.').max(150),
  gender: z.enum(['male', 'female'], {
    message: 'Please select a gender (Male or Female).',
  }),
  email: z.string().trim().email().max(180).optional().or(z.literal('')),
  phone: z.string().trim().max(50).optional().or(z.literal('')),
  cellLeaderName: z.string().trim().max(140).optional().or(z.literal('')),
  invitedBy: z.string().trim().max(140).optional().or(z.literal('')),
  bookReceived: z.boolean().default(false),
  status: z.enum(['enrolled', 'active', 'graduated', 'dropped']).default('active'),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator'])
  const body = await readBody(event)
  const parsed = createStudentSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid student payload.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  const studentCode = `LC-B${parsed.data.batchId}-${String(Date.now()).slice(-4)}`

  const [res] = await db.insert(lifeclassStudents).values({
    batchId: parsed.data.batchId,
    studentCode,
    fullName: parsed.data.fullName,
    gender: parsed.data.gender,
    email: parsed.data.email || null,
    phone: parsed.data.phone || null,
    cellLeaderName: parsed.data.cellLeaderName || null,
    invitedBy: parsed.data.invitedBy || null,
    bookReceived: parsed.data.bookReceived,
    status: parsed.data.status,
    notes: parsed.data.notes || null,
  })

  await db.insert(lifeclassUpdates).values({
    batchId: parsed.data.batchId,
    authorId: actor.id,
    updateType: 'system',
    title: `Student Enrolled: ${parsed.data.fullName}`,
    body: `${parsed.data.fullName} (${studentCode}) was added by ${actor.fullName}${parsed.data.cellLeaderName ? ` under Cell Leader ${parsed.data.cellLeaderName}` : ''}.`,
  })

  setResponseStatus(event, 201)
  return {
    ok: true,
    id: Number(res.insertId),
    studentCode,
  }
})
