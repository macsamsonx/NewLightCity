import { z } from 'zod'
import { requireRoles } from '../../../utils/auth'
import { getDb } from '../../../db'
import {
  messages,
  serviceSchedules,
  ministries,
  pastors,
  galleryPhotos,
} from '../../../db/schema'

const messageSchema = z.object({
  category: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(2000),
  thumbnailUrl: z.string().trim().min(1).max(255),
  thumbnailAlt: z.string().trim().min(1).max(200).default('Message thumbnail'),
  externalUrl: z.string().trim().min(1).max(500),
  videoEmbedUrl: z.string().trim().max(500).nullable().optional(),
  speaker: z.string().trim().max(120).nullable().optional(),
  preachedAt: z.string().trim().max(30).nullable().optional(),
  sortOrder: z.coerce.number().int().default(10),
})

const scheduleSchema = z.object({
  title: z.string().trim().min(1).max(150),
  dayLabel: z.string().trim().min(1).max(80),
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  startTimes24h: z.string().trim().min(1).max(100),
  eventPillText: z.string().trim().min(1).max(60),
  scheduleRightLine1: z.string().trim().min(1).max(60),
  scheduleRightLine2: z.string().trim().min(1).max(60),
  eventDescription: z.string().trim().min(1).max(1000),
  scheduleDescription: z.string().trim().min(1).max(1000),
  showInEvents: z.boolean().default(true),
  showInSchedule: z.boolean().default(true),
  isCountdownTarget: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(10),
})

const ministrySchema = z.object({
  slug: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(1000),
  imageUrl: z.string().trim().min(1).max(255),
  imageAlt: z.string().trim().min(1).max(200),
  isFeatured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(10),
})

const pastorSchema = z.object({
  name: z.string().trim().min(1).max(150),
  role: z.string().trim().min(1).max(120),
  photoUrl: z.string().trim().min(1).max(255),
  bio: z.string().trim().max(2000).nullable().optional(),
  sortOrder: z.coerce.number().int().default(10),
})

const gallerySchema = z.object({
  caption: z.string().trim().min(1).max(120),
  imageUrl: z.string().trim().min(1).max(255),
  imageAlt: z.string().trim().min(1).max(200),
  isFeatured: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(10),
})

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])
  const resource = getRouterParam(event, 'resource')
  const body = await readBody(event)
  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  if (resource === 'messages') {
    const parsed = messageSchema.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    const [res] = await db.insert(messages).values({
      ...parsed.data,
      videoEmbedUrl: parsed.data.videoEmbedUrl || null,
      speaker: parsed.data.speaker || null,
      preachedAt: parsed.data.preachedAt || null,
    })
    setResponseStatus(event, 201)
    return { ok: true, id: Number(res.insertId) }
  }

  if (resource === 'schedules') {
    const parsed = scheduleSchema.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    const [res] = await db.insert(serviceSchedules).values(parsed.data)
    setResponseStatus(event, 201)
    return { ok: true, id: Number(res.insertId) }
  }

  if (resource === 'ministries') {
    const parsed = ministrySchema.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    const [res] = await db.insert(ministries).values(parsed.data)
    setResponseStatus(event, 201)
    return { ok: true, id: Number(res.insertId) }
  }

  if (resource === 'pastors') {
    const parsed = pastorSchema.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    const [res] = await db.insert(pastors).values({
      ...parsed.data,
      bio: parsed.data.bio || null,
    })
    setResponseStatus(event, 201)
    return { ok: true, id: Number(res.insertId) }
  }

  if (resource === 'gallery') {
    const parsed = gallerySchema.safeParse(body)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message })
    const [res] = await db.insert(galleryPhotos).values(parsed.data)
    setResponseStatus(event, 201)
    return { ok: true, id: Number(res.insertId) }
  }

  throw createError({ statusCode: 404, statusMessage: `Unknown content resource: ${resource}` })
})
