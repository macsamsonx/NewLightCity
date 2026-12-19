import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import { lifeclassBatches, lifeclassSessions } from '../../../db/schema'

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

const patchBatchSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  startDate: z.string().trim().max(20).optional(),
  encounterDate: z.string().trim().max(20).nullable().optional(),
  graduationDate: z.string().trim().max(20).nullable().optional(),
  meetingSchedule: z.string().trim().max(120).optional(),
  coordinatorId: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(['upcoming', 'active', 'completed', 'archived']).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  sessions: z
    .array(
      z.object({
        id: z.number().int().positive(),
        sessionDate: z.string().trim().refine(isRealDate, 'Enter a valid date for every session.'),
      }),
    )
    .max(50)
    .optional(),
})

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin'])
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid batch ID.' })
  }

  const body = await readBody(event)
  const parsed = patchBatchSchema.safeParse(body)
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)
  const { sessions: sessionDates, ...batchFields } = parsed.data

  if (!sessionDates?.length) {
    await db.update(lifeclassBatches).set(batchFields).where(eq(lifeclassBatches.id, id))
    return { ok: true }
  }

  const saved = await db.select().from(lifeclassSessions).where(eq(lifeclassSessions.batchId, id))
  const newDates = new Map(sessionDates.map((s) => [s.id, s.sessionDate]))
  const savedIds = new Set(saved.map((s) => s.id))
  if ([...newDates.keys()].some((sessionId) => !savedIds.has(sessionId))) {
    throw createError({ statusCode: 400, statusMessage: 'A session does not belong to this class.' })
  }

  // The class's own dates always come from its sessions, so the two can't drift apart.
  const dateOf = (match: (s: (typeof saved)[number]) => boolean) => {
    const session = saved.find(match)
    return session ? (newDates.get(session.id) ?? session.sessionDate) : null
  }
  const startDate = dateOf((s) => s.sessionType === 'weekly_class' && s.weekNumber === 1)
  const encounterDate = dateOf((s) => s.sessionType === 'encounter')
  const graduationDate = dateOf((s) => s.sessionType === 'graduation')

  await db.transaction(async (tx) => {
    for (const session of saved) {
      const sessionDate = newDates.get(session.id)
      if (!sessionDate || sessionDate === session.sessionDate) continue
      await tx
        .update(lifeclassSessions)
        .set({ sessionDate })
        .where(eq(lifeclassSessions.id, session.id))
    }
    await tx
      .update(lifeclassBatches)
      .set({
        ...batchFields,
        ...(startDate ? { startDate } : {}),
        ...(encounterDate ? { encounterDate } : {}),
        ...(graduationDate ? { graduationDate } : {}),
      })
      .where(eq(lifeclassBatches.id, id))
  })

  return { ok: true }
})
