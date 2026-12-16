import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import {
  lifeclassAttendance,
  lifeclassSessions,
  lifeclassStudents,
  lifeclassUpdates,
} from '../../db/schema'

const attendanceBodySchema = z.object({
  batchId: z.coerce.number().int().positive(),
  sessionId: z.coerce.number().int().positive(),
  entries: z
    .array(
      z.object({
        studentId: z.coerce.number().int().positive(),
        status: z.enum(['present', 'late', 'absent', 'excused']),
        remarks: z.string().trim().max(255).optional().or(z.literal('')),
      }),
    )
    .min(1),
})

export default defineEventHandler(async (event) => {
  const actor = await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator'])
  const body = await readBody(event)
  const parsed = attendanceBodySchema.safeParse(body)

  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message || 'Invalid attendance submission.',
    })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [session] = await db
    .select()
    .from(lifeclassSessions)
    .where(eq(lifeclassSessions.id, parsed.data.sessionId))
    .limit(1)

  if (!session) {
    throw createError({ statusCode: 404, statusMessage: 'Session not found.' })
  }

  for (const entry of parsed.data.entries) {
    await db
      .insert(lifeclassAttendance)
      .values({
        batchId: parsed.data.batchId,
        sessionId: parsed.data.sessionId,
        studentId: entry.studentId,
        status: entry.status,
        remarks: entry.remarks || null,
        recordedBy: actor.id,
      })
      .onDuplicateKeyUpdate({
        set: {
          status: entry.status,
          remarks: entry.remarks || null,
          recordedBy: actor.id,
        },
      })

    // If Encounter Weekend session is marked present/late, auto-sync student's encounterAttended flag!
    if (session.sessionType === 'encounter' && (entry.status === 'present' || entry.status === 'late')) {
      await db
        .update(lifeclassStudents)
        .set({ encounterAttended: true })
        .where(eq(lifeclassStudents.id, entry.studentId))
    }
  }

  const presentCount = parsed.data.entries.filter(
    (e) => e.status === 'present' || e.status === 'late',
  ).length

  await db.insert(lifeclassUpdates).values({
    batchId: parsed.data.batchId,
    authorId: actor.id,
    updateType: 'attendance',
    title: `Attendance Recorded: ${session.title}`,
    body: `${presentCount} of ${parsed.data.entries.length} students marked present/late by ${actor.fullName}.`,
  })

  return {
    ok: true,
    presentCount,
    totalCount: parsed.data.entries.length,
  }
})
