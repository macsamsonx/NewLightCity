import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import { lifeclassStudents, lifeclassUpdates } from '../../../db/schema'

const patchStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  gender: z.enum(['male', 'female']).optional(),
  email: z.string().trim().email().max(180).nullable().optional().or(z.literal('')),
  phone: z.string().trim().max(50).nullable().optional().or(z.literal('')),
  cellLeaderName: z.string().trim().max(140).nullable().optional().or(z.literal('')),
  invitedBy: z.string().trim().max(140).nullable().optional().or(z.literal('')),
  bookReceived: z.boolean().optional(),
  encounterAttended: z.boolean().optional(),
  dateOfNewBirth: z.string().trim().max(20).nullable().optional().or(z.literal('')),
  baptismReady: z.boolean().optional(),
  baptized: z.boolean().optional(),
  baptismDate: z.string().trim().max(20).nullable().optional().or(z.literal('')),
  status: z.enum(['enrolled', 'active', 'graduated', 'dropped']).optional(),
  notes: z.string().trim().max(2000).nullable().optional().or(z.literal('')),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid student ID.' })
  }

  const body = await readBody(event)
  const parsed = patchStudentSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [before] = await db
    .select()
    .from(lifeclassStudents)
    .where(eq(lifeclassStudents.id, id))
    .limit(1)

  if (!before) {
    throw createError({ statusCode: 404, statusMessage: 'Student not found.' })
  }

  const cleanUpdates: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(parsed.data)) {
    if (v !== undefined) {
      cleanUpdates[k] = v === '' ? null : v
    }
  }

  if (Object.keys(cleanUpdates).length > 0) {
    await db.update(lifeclassStudents).set(cleanUpdates).where(eq(lifeclassStudents.id, id))
  }

  // Log celebratory milestone updates for Pastors!
  if (parsed.data.encounterAttended === true && !before.encounterAttended) {
    await db.insert(lifeclassUpdates).values({
      batchId: before.batchId,
      authorId: actor.id,
      updateType: 'milestone',
      title: `Encounter Completed: ${before.fullName}`,
      body: `${before.fullName} completed the Encounter Weekend${parsed.data.dateOfNewBirth ? ` (Date of New Birth: ${parsed.data.dateOfNewBirth})` : ''}.`,
    })
  }

  if (parsed.data.baptized === true && !before.baptized) {
    await db.insert(lifeclassUpdates).values({
      batchId: before.batchId,
      authorId: actor.id,
      updateType: 'milestone',
      title: `Water Baptism Celebrated: ${before.fullName}`,
      body: `${before.fullName} was baptized in water${parsed.data.baptismDate ? ` on ${parsed.data.baptismDate}` : ''}. Praise God!`,
    })
  }

  return { ok: true }
})
