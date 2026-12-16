import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../../utils/auth'
import { getDb } from '../../../../db'
import {
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassStudents,
  lifeclassUpdates,
} from '../../../../db/schema'

const recordsBodySchema = z.object({
  entries: z
    .array(
      z.object({
        studentId: z.coerce.number().int().positive(),
        status: z.enum(['pending', 'submitted', 'checked', 'needs_revision']),
        answerText: z.string().trim().max(4000).optional().or(z.literal('')),
        score: z.coerce.number().int().min(0).max(100).nullable().optional(),
        remarks: z.string().trim().max(1000).optional().or(z.literal('')),
      }),
    )
    .min(1),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator'])
  const activityId = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(activityId) || activityId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid activity ID.' })
  }

  const body = await readBody(event)
  const parsed = recordsBodySchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid activity records.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [activity] = await db
    .select()
    .from(lifeclassActivities)
    .where(eq(lifeclassActivities.id, activityId))
    .limit(1)

  if (!activity) {
    throw createError({ statusCode: 404, statusMessage: 'Activity not found.' })
  }

  const now = new Date()
  for (const entry of parsed.data.entries) {
    const isChecked = entry.status === 'checked' || entry.status === 'needs_revision'
    await db
      .insert(lifeclassActivityRecords)
      .values({
        activityId,
        studentId: entry.studentId,
        status: entry.status,
        answerText: entry.answerText || null,
        score: entry.score ?? null,
        checkedBy: isChecked ? actor.id : null,
        checkedAt: isChecked ? now : null,
        remarks: entry.remarks || null,
      })
      .onDuplicateKeyUpdate({
        set: {
          status: entry.status,
          answerText: entry.answerText || null,
          score: entry.score ?? null,
          checkedBy: isChecked ? actor.id : null,
          checkedAt: isChecked ? now : null,
          remarks: entry.remarks || null,
        },
      })

    // If Day 62 Water Baptism Readiness Checklist is checked off, auto-mark student baptismReady!
    if (activity.activityType === 'baptism_checklist' && entry.status === 'checked') {
      await db
        .update(lifeclassStudents)
        .set({ baptismReady: true })
        .where(eq(lifeclassStudents.id, entry.studentId))
    }
  }

  const checkedCount = parsed.data.entries.filter((e) => e.status === 'checked').length
  await db.insert(lifeclassUpdates).values({
    batchId: activity.batchId,
    authorId: actor.id,
    updateType: 'activity',
    title: `Activity Checked: ${activity.title}`,
    body: `${checkedCount} of ${parsed.data.entries.length} student submissions verified by ${actor.fullName}.`,
  })

  return { ok: true, checkedCount }
})
