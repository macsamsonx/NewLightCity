import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import {
  lifeclassActivities,
  lifeclassCurriculumDays,
  lifeclassUpdates,
} from '../../db/schema'

const createActivitySchema = z.object({
  batchId: z.coerce.number().int().positive('Please select a batch.'),
  fromCurriculumDay: z.coerce.number().int().min(1).max(63).optional(),
  weekNumber: z.coerce.number().int().min(1).max(9).default(1),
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
    .default('book_live_lesson'),
  title: z.string().trim().min(2).max(200).optional(),
  instructions: z.string().trim().min(2).max(4000).optional(),
  maxScore: z.coerce.number().int().min(1).max(100).default(10),
  dueDate: z.string().trim().max(20).optional().or(z.literal('')),
  isRequired: z.boolean().default(true),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator'])
  const body = await readBody(event)
  const parsed = createActivitySchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid activity payload.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  let weekNumber = parsed.data.weekNumber
  let dayNumber = parsed.data.dayNumber ?? null
  let title = parsed.data.title || ''
  let instructions = parsed.data.instructions || ''
  let activityType = parsed.data.activityType

  if (parsed.data.fromCurriculumDay) {
    const [day] = await db
      .select()
      .from(lifeclassCurriculumDays)
      .where(eq(lifeclassCurriculumDays.dayNumber, parsed.data.fromCurriculumDay))
      .limit(1)

    if (!day) {
      throw createError({ statusCode: 404, statusMessage: 'Curriculum day not found.' })
    }

    weekNumber = day.weekNumber
    dayNumber = day.dayNumber
    activityType = day.dayNumber === 62 ? 'baptism_checklist' : 'book_live_lesson'
    title = title || `Day ${day.dayNumber}: ${day.dayTitle}`
    instructions =
      instructions ||
      `Live the Lesson:\n${day.liveTheLesson}\n\nRemember the Lesson:\n"${day.rememberLesson}"\n\nStudy the Word:\n${day.bibleReadings}`
  }

  if (!title || !instructions) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Activity title and instructions are required.',
    })
  }

  const [res] = await db.insert(lifeclassActivities).values({
    batchId: parsed.data.batchId,
    weekNumber,
    dayNumber,
    activityType,
    title,
    instructions,
    maxScore: parsed.data.maxScore,
    dueDate: parsed.data.dueDate || null,
    isRequired: parsed.data.isRequired,
    createdBy: actor.id,
  })

  await db.insert(lifeclassUpdates).values({
    batchId: parsed.data.batchId,
    authorId: actor.id,
    updateType: 'activity',
    title: `Activity Assigned (Week ${weekNumber}): ${title}`,
    body: `${actor.fullName} added "${title}" to the batch activity tracker.`,
  })

  setResponseStatus(event, 201)
  return { ok: true, id: Number(res.insertId) }
})
