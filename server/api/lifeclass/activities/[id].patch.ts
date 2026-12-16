import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import { lifeclassActivities } from '../../../db/schema'

const patchActivitySchema = z.object({
  weekNumber: z.coerce.number().int().min(1).max(9).optional(),
  dayNumber: z.coerce.number().int().min(1).max(63).nullable().optional(),
  activityType: z
    .enum([
      'book_live_lesson',
      'bible_reading',
      'reflection',
      'quiz',
      'encounter_prep',
      'baptism_checklist',
      'custom',
    ])
    .optional(),
  title: z.string().trim().min(2).max(200).optional(),
  instructions: z.string().trim().min(2).max(4000).optional(),
  maxScore: z.coerce.number().int().min(1).max(100).optional(),
  dueDate: z.string().trim().max(20).nullable().optional().or(z.literal('')),
  isRequired: z.boolean().optional(),
})

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activity ID.' })
  }

  const body = await readBody(event)
  const parsed = patchActivitySchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
  }

  const updates: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(parsed.data)) {
    if (v !== undefined) updates[k] = v === '' ? null : v
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  await db.update(lifeclassActivities).set(updates).where(eq(lifeclassActivities.id, id))

  return { ok: true }
})
