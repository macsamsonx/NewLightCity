import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../../utils/auth'
import {
  BIBLE_READING_ACTIVITY,
  PRAYER_ACTIVITY,
  WORKBOOK_PARTS,
  findWorkbookActivities,
} from '../../../../utils/lifeclassWorkbook'
import { getDb } from '../../../../db'
import {
  lifeclassActivities,
  lifeclassActivityRecords,
  lifeclassBatches,
  lifeclassCurriculumDays,
  lifeclassStudents,
  lifeclassUpdates,
} from '../../../../db/schema'
import type { LifeClassWorkbookPart } from '../../../../../shared/types/admin'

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
              /** Devotion */
              checked: z.boolean(),
              bible: z.boolean().optional(),
              prayer: z.boolean().optional(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
})

type DayEntry = z.infer<typeof weekChecksBodySchema>['entries'][number]['days'][number]

function dayValue(day: DayEntry, part: LifeClassWorkbookPart): boolean | undefined {
  return part === 'devotion' ? day.checked : day[part]
}

function describeActivity(
  part: LifeClassWorkbookPart,
  day: typeof lifeclassCurriculumDays.$inferSelect,
) {
  if (part === 'bible') {
    return {
      activityType: BIBLE_READING_ACTIVITY,
      title: `Day ${day.dayNumber}: Bible Reading`,
      instructions: day.bibleReadings,
    }
  }
  if (part === 'prayer') {
    return {
      activityType: PRAYER_ACTIVITY,
      title: `Day ${day.dayNumber}: Prayer`,
      instructions: 'Prayer Life: what the student prayed for today.',
    }
  }
  return {
    activityType: day.dayNumber === 62 ? 'baptism_checklist' : 'book_live_lesson',
    title: `Day ${day.dayNumber}: ${day.dayTitle}`,
    instructions: `Live the Lesson:\n${day.liveTheLesson}\n\nRemember the Lesson:\n"${day.rememberLesson}"\n\nStudy the Word:\n${day.bibleReadings}`,
  }
}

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
  const entries = parsed.data.entries

  // Bible Reading and Prayer are only touched when the page sends them, so a part it leaves out
  // keeps whatever is already recorded.
  const sentParts = WORKBOOK_PARTS.filter((part) =>
    entries.some((entry) => entry.days.some((day) => dayValue(day, part) !== undefined)),
  )

  const now = new Date()
  const { totalChecked, totalSlots, activityIdsByDay } = await db.transaction(async (tx) => {
    // One save at a time per class, so two leaders can't both create the same week's activities.
    const [batch] = await tx
      .select({ id: lifeclassBatches.id })
      .from(lifeclassBatches)
      .where(eq(lifeclassBatches.id, batchId))
      .for('update')
    if (!batch) throw createError({ statusCode: 404, statusMessage: 'LifeClass batch not found.' })

    const loadActivities = () =>
      tx
        .select()
        .from(lifeclassActivities)
        .where(
          and(
            eq(lifeclassActivities.batchId, batchId),
            inArray(lifeclassActivities.dayNumber, dayNumbers),
          ),
        )
        .orderBy(asc(lifeclassActivities.id))

    let activities = findWorkbookActivities(await loadActivities())

    // Create any missing book activities for this class. Devotion goes first.
    const missing = sentParts.flatMap((part) =>
      weekCurriculumDays
        .filter((day) => !activities[part].has(day.dayNumber))
        .map((day) => ({
          batchId,
          weekNumber: day.weekNumber,
          dayNumber: day.dayNumber,
          ...describeActivity(part, day),
          maxScore: 10,
          dueDate: null,
          isRequired: true,
          createdBy: actor.id,
        })),
    )
    if (missing.length > 0) {
      await tx.insert(lifeclassActivities).values(missing)
      activities = findWorkbookActivities(await loadActivities())
    }

    // Existing records, to keep custom scores and days still under review
    const activityIds = sentParts.flatMap((part) =>
      [...activities[part].values()].map((act) => act.id),
    )
    const existingRecords = await tx
      .select()
      .from(lifeclassActivityRecords)
      .where(inArray(lifeclassActivityRecords.activityId, activityIds))
    const existingRecordMap = new Map(
      existingRecords.map((r) => [`${r.activityId}:${r.studentId}`, r]),
    )

    let totalChecked = 0
    let totalSlots = 0
    const records: (typeof lifeclassActivityRecords.$inferInsert)[] = []
    const baptismReadyIds: number[] = []

    for (const entry of entries) {
      for (const day of entry.days) {
        for (const part of sentParts) {
          const checked = dayValue(day, part)
          const act = activities[part].get(day.dayNumber)
          if (checked === undefined || !act) continue

          totalSlots += 1
          if (checked) totalChecked += 1

          const prev = existingRecordMap.get(`${act.id}:${entry.studentId}`)

          // An unchecked day may already be under review from the detailed scores form.
          // Leave that record alone so a whole-week save never wipes its status or partial score.
          if (!checked && (prev?.status === 'submitted' || prev?.status === 'needs_revision')) {
            continue
          }

          records.push({
            activityId: act.id,
            studentId: entry.studentId,
            status: checked ? 'checked' : 'pending',
            // Checked awards full points (preserving any custom non-zero score if already entered).
            // Unchecked inside a saved week records 0 so incomplete days accurately reflect in Grade %.
            score: checked ? prev?.score || act.maxScore : 0,
            checkedBy: actor.id,
            checkedAt: now,
          })

          // Auto-sync Day 62 Water Baptism Readiness Checklist!
          if (part === 'devotion' && day.dayNumber === 62 && checked) {
            baptismReadyIds.push(entry.studentId)
          }
        }
      }
    }

    // Answers and remarks are left out of the update, so they stay as they were.
    for (let i = 0; i < records.length; i += 500) {
      await tx
        .insert(lifeclassActivityRecords)
        .values(records.slice(i, i + 500))
        .onDuplicateKeyUpdate({
          set: {
            status: sql`values(status)`,
            score: sql`values(score)`,
            checkedBy: sql`values(checked_by)`,
            checkedAt: sql`values(checked_at)`,
          },
        })
    }

    if (baptismReadyIds.length > 0) {
      await tx
        .update(lifeclassStudents)
        .set({ baptismReady: true })
        .where(inArray(lifeclassStudents.id, baptismReadyIds))
    }

    await tx.insert(lifeclassUpdates).values({
      batchId,
      authorId: actor.id,
      updateType: 'activity',
      title: `Week ${weekNumber} Workbook Checked`,
      body: `${totalChecked} of ${totalSlots} workbook boxes checked across ${entries.length} students by ${actor.fullName}.`,
    })

    const activityIdsByDay: Record<number, number> = {}
    for (const [dayNumber, act] of activities.devotion) activityIdsByDay[dayNumber] = act.id

    return { totalChecked, totalSlots, activityIdsByDay }
  })

  return {
    ok: true,
    weekNumber,
    totalChecked,
    totalSlots,
    activityIdsByDay,
  }
})
