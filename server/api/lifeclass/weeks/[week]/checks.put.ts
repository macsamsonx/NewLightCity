import { and, asc, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../../utils/auth'
import { getDb } from '../../../../db'
import {
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassCurriculumDays,
  lifeclassStudents,
  lifeclassUpdates,
} from '../../../../db/schema'

const weekChecksBodySchema = z.object({
  batchId: z.coerce.number().int().positive(),
  entries: z
    .array(
      z.object({
        studentId: z.coerce.number().int().positive(),
        days: z
          .array(
            z.object({
              dayNumber: z.coerce.number().int().min(1).max(63),
              checked: z.boolean(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator'])
  const weekNumber = Number(getRouterParam(event, 'week'))
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 9) {
    throw createError({ statusCode: 400, statusMessage: 'Week must be between 1 and 9.' })
  }

  const body = await readBody(event)
  const parsed = weekChecksBodySchema.safeParse(body)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid weekly check payload.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  const batchId = parsed.data.batchId

  // Load the 7 curriculum days for this week
  const weekCurriculumDays = await db
    .select()
    .from(lifeclassCurriculumDays)
    .where(eq(lifeclassCurriculumDays.weekNumber, weekNumber))
    .orderBy(asc(lifeclassCurriculumDays.dayNumber))

  if (weekCurriculumDays.length === 0) {
    throw createError({ statusCode: 404, statusMessage: `No curriculum found for Week ${weekNumber}.` })
  }

  const dayNumbers = weekCurriculumDays.map((d) => d.dayNumber)
  const existingActivities = await db
    .select()
    .from(lifeclassActivities)
    .where(
      and(
        eq(lifeclassActivities.batchId, batchId),
        inArray(lifeclassActivities.dayNumber, dayNumbers),
      ),
    )

  // Map dayNumber -> { id, maxScore }, auto-provisioning any missing book days cleanly
  const activityByDay = new Map<number, { id: number; maxScore: number }>()
  for (const act of existingActivities) {
    if (act.dayNumber !== null && !activityByDay.has(act.dayNumber)) {
      activityByDay.set(act.dayNumber, { id: act.id, maxScore: act.maxScore })
    }
  }

  for (const day of weekCurriculumDays) {
    if (!activityByDay.has(day.dayNumber)) {
      const [res] = await db.insert(lifeclassActivities).values({
        batchId,
        weekNumber: day.weekNumber,
        dayNumber: day.dayNumber,
        activityType: day.dayNumber === 62 ? 'baptism_checklist' : 'book_live_lesson',
        title: `Day ${day.dayNumber}: ${day.dayTitle}`,
        instructions: `Live the Lesson:\n${day.liveTheLesson}\n\nRemember the Lesson:\n"${day.rememberLesson}"\n\nStudy the Word:\n${day.bibleReadings}`,
        maxScore: 10,
        dueDate: null,
        isRequired: true,
        createdBy: actor.id,
      })
      activityByDay.set(day.dayNumber, { id: Number(res.insertId), maxScore: 10 })
    }
  }

  // Fetch existing student records for these activities to preserve any custom answers/remarks/scores
  const weekActivityIds = Array.from(activityByDay.values()).map((a) => a.id)
  const existingRecords =
    weekActivityIds.length > 0
      ? await db
          .select()
          .from(lifeclassActivityRecords)
          .where(inArray(lifeclassActivityRecords.activityId, weekActivityIds))
      : []

  const existingRecordMap = new Map(
    existingRecords.map((r) => [`${r.activityId}:${r.studentId}`, r]),
  )

  const now = new Date()
  let totalChecked = 0
  let totalSlots = 0

  for (const entry of parsed.data.entries) {
    for (const dayEntry of entry.days) {
      const actInfo = activityByDay.get(dayEntry.dayNumber)
      if (!actInfo) continue

      totalSlots += 1
      if (dayEntry.checked) totalChecked += 1

      const prev = existingRecordMap.get(`${actInfo.id}:${entry.studentId}`)
      const nextStatus = dayEntry.checked ? 'checked' : 'pending'
      // Checked awards full points (preserving any custom non-zero score if already entered).
      // Unchecked inside a saved week records 0 so incomplete days accurately reflect in Grade %.
      const nextScore = dayEntry.checked
        ? prev && prev.score !== null && prev.score > 0
          ? prev.score
          : actInfo.maxScore
        : 0

      await db
        .insert(lifeclassActivityRecords)
        .values({
          activityId: actInfo.id,
          studentId: entry.studentId,
          status: nextStatus,
          answerText: prev?.answerText ?? null,
          score: nextScore,
          checkedBy: actor.id,
          checkedAt: now,
          remarks: prev?.remarks ?? null,
        })
        .onDuplicateKeyUpdate({
          set: {
            status: nextStatus,
            score: nextScore,
            checkedBy: actor.id,
            checkedAt: now,
          },
        })

      // Auto-sync Day 62 Water Baptism Readiness Checklist!
      if (dayEntry.dayNumber === 62 && dayEntry.checked) {
        await db
          .update(lifeclassStudents)
          .set({ baptismReady: true })
          .where(eq(lifeclassStudents.id, entry.studentId))
      }
    }
  }

  await db.insert(lifeclassUpdates).values({
    batchId,
    authorId: actor.id,
    updateType: 'activity',
    title: `Week ${weekNumber} Workbook Checked`,
    body: `${totalChecked} of ${totalSlots} daily workbook lessons checked across ${parsed.data.entries.length} students by ${actor.fullName}.`,
  })

  const activityIdsByDay: Record<number, number> = {}
  for (const [dayNum, info] of activityByDay.entries()) {
    activityIdsByDay[dayNum] = info.id
  }

  return {
    ok: true,
    weekNumber,
    totalChecked,
    totalSlots,
    activityIdsByDay,
  }
})
