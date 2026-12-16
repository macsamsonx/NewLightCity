import { z } from 'zod'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { lifeclassBatches, lifeclassSessions, lifeclassUpdates } from '../../db/schema'

const createBatchSchema = z.object({
  batchCode: z.string().trim().min(2).max(40).optional().or(z.literal('')),
  name: z.string().trim().min(2, 'Batch name is required.').max(160),
  startDate: z.string().trim().min(4, 'Start date is required.').max(20),
  encounterDate: z.string().trim().max(20).optional().or(z.literal('')),
  graduationDate: z.string().trim().max(20).optional().or(z.literal('')),
  meetingSchedule: z.string().trim().min(2).max(120).default('Every Sunday · 10:30 AM'),
  coordinatorId: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(['upcoming', 'active', 'completed', 'archived']).default('active'),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
})

function addDaysIso(baseIso: string, offsetDays: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`)
  if (Number.isNaN(dt.getTime())) return baseIso
  dt.setUTCDate(dt.getUTCDate() + offsetDays)
  return dt.toISOString().slice(0, 10)
}

const DEFAULT_MILESTONE_SESSIONS = [
  { num: 1, type: 'weekly_class', week: 1, title: 'Week 1: Learning from Our Mistakes', dayOffset: 0 },
  { num: 2, type: 'weekly_class', week: 2, title: 'Week 2: The Best Deal of Your Life', dayOffset: 7 },
  { num: 3, type: 'weekly_class', week: 3, title: 'Week 3: The Best Experience of Your Life', dayOffset: 14 },
  { num: 4, type: 'weekly_class', week: 4, title: 'Week 4: Life Is a Battle', dayOffset: 21 },
  { num: 5, type: 'encounter', week: null, title: 'Encounter Weekend (Date of New Birth)', dayOffset: 27 },
  { num: 6, type: 'weekly_class', week: 5, title: 'Week 5: Encounter — After the Encounter', dayOffset: 28 },
  { num: 7, type: 'weekly_class', week: 6, title: 'Week 6: Discover the Secret That Transforms Your Life', dayOffset: 35 },
  { num: 8, type: 'weekly_class', week: 7, title: 'Week 7: Your Decisions Define You', dayOffset: 42 },
  { num: 9, type: 'weekly_class', week: 8, title: 'Week 8: Nothing Less Than God’s Best', dayOffset: 49 },
  { num: 10, type: 'weekly_class', week: 9, title: 'Week 9: A New Beginning', dayOffset: 56 },
  { num: 11, type: 'graduation', week: null, title: 'Water Baptism & LifeClass Graduation', dayOffset: 63 },
] as const

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin'])
  const body = await readBody(event)
  const parsed = createBatchSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid batch payload.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const batchCode =
    parsed.data.batchCode && parsed.data.batchCode.length >= 2
      ? parsed.data.batchCode.toUpperCase()
      : `LC-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`

  const computedEncounter = parsed.data.encounterDate || addDaysIso(parsed.data.startDate, 27)
  const computedGrad = parsed.data.graduationDate || addDaysIso(parsed.data.startDate, 63)

  const [res] = await db.insert(lifeclassBatches).values({
    batchCode,
    name: parsed.data.name,
    startDate: parsed.data.startDate,
    encounterDate: computedEncounter,
    graduationDate: computedGrad,
    meetingSchedule: parsed.data.meetingSchedule,
    coordinatorId: parsed.data.coordinatorId || null,
    status: parsed.data.status,
    notes: parsed.data.notes || null,
  })

  const batchId = Number(res.insertId)

  // Auto-generate all 11 milestone sessions (Weeks 1-4, Encounter, Weeks 5-9, Graduation)
  await db.insert(lifeclassSessions).values(
    DEFAULT_MILESTONE_SESSIONS.map((s) => ({
      batchId,
      sessionNumber: s.num,
      sessionType: s.type,
      weekNumber: s.week,
      title: s.title,
      sessionDate:
        s.type === 'encounter'
          ? computedEncounter
          : s.type === 'graduation'
            ? computedGrad
            : addDaysIso(parsed.data.startDate, s.dayOffset),
    })),
  )

  await db.insert(lifeclassUpdates).values({
    batchId,
    authorId: actor.id,
    updateType: 'milestone',
    title: `New LifeClass Batch Created: ${parsed.data.name}`,
    body: `Batch ${batchCode} starts on ${parsed.data.startDate} (${parsed.data.meetingSchedule}). Encounter Weekend scheduled for ${computedEncounter}; Graduation on ${computedGrad}.`,
  })

  setResponseStatus(event, 201)
  return {
    ok: true,
    id: batchId,
    batchCode,
  }
})
