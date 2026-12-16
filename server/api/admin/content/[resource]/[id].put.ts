import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireRoles } from '../../../../utils/auth'
import { getDb } from '../../../../db'
import {
  messages,
  serviceSchedules,
  ministries,
  pastors,
  galleryPhotos,
} from '../../../../db/schema'

const messagePatch = z.object({
  category: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().min(1).max(2000).optional(),
  thumbnailUrl: z.string().trim().min(1).max(255).optional(),
  thumbnailAlt: z.string().trim().min(1).max(200).optional(),
  externalUrl: z.string().trim().min(1).max(500).optional(),
  videoEmbedUrl: z.string().trim().max(500).nullable().optional(),
  speaker: z.string().trim().max(120).nullable().optional(),
  preachedAt: z.string().trim().max(30).nullable().optional(),
  sortOrder: z.coerce.number().int().optional(),
})

const schedulePatch = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  dayLabel: z.string().trim().min(1).max(80).optional(),
  dayOfWeek: z.coerce.number().int().min(0).max(6).optional(),
  startTimes24h: z.string().trim().min(1).max(100).optional(),
  eventPillText: z.string().trim().min(1).max(60).optional(),
  scheduleRightLine1: z.string().trim().min(1).max(60).optional(),
  scheduleRightLine2: z.string().trim().min(1).max(60).optional(),
  eventDescription: z.string().trim().min(1).max(1000).optional(),
  scheduleDescription: z.string().trim().min(1).max(1000).optional(),
  showInEvents: z.boolean().optional(),
  showInSchedule: z.boolean().optional(),
  isCountdownTarget: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
})

const ministryPatch = z.object({
  slug: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().min(1).max(1000).optional(),
  imageUrl: z.string().trim().min(1).max(255).optional(),
  imageAlt: z.string().trim().min(1).max(200).optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
})

const pastorPatch = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  role: z.string().trim().min(1).max(120).optional(),
  photoUrl: z.string().trim().min(1).max(255).optional(),
  bio: z.string().trim().max(2000).nullable().optional(),
  sortOrder: z.coerce.number().int().optional(),
})

const galleryPatch = z.object({
  caption: z.string().trim().min(1).max(120).optional(),
  imageUrl: z.string().trim().min(1).max(255).optional(),
  imageAlt: z.string().trim().min(1).max(200).optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
})

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])
  const resource = getRouterParam(event, 'resource')
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid ID.' })
  }

  const body = await readBody(event)
  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  if (resource === 'messages') {
    const parsed = messagePatch.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    await db.update(messages).set(parsed.data).where(eq(messages.id, id))
    return { ok: true }
  }
  if (resource === 'schedules') {
    const parsed = schedulePatch.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    await db.update(serviceSchedules).set(parsed.data).where(eq(serviceSchedules.id, id))
    return { ok: true }
  }
  if (resource === 'ministries') {
    const parsed = ministryPatch.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    await db.update(ministries).set(parsed.data).where(eq(ministries.id, id))
    return { ok: true }
  }
  if (resource === 'pastors') {
    const parsed = pastorPatch.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    await db.update(pastors).set(parsed.data).where(eq(pastors.id, id))
    return { ok: true }
  }
  if (resource === 'gallery') {
    const parsed = galleryPatch.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    await db.update(galleryPhotos).set(parsed.data).where(eq(galleryPhotos.id, id))
    return { ok: true }
  }

  throw createError({ statusCode: 404, statusMessage: `Unknown content resource: ${resource}` })
})
