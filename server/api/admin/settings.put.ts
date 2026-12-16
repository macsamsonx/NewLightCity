import { z } from 'zod'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { siteSettings } from '../../db/schema'

const settingsSchema = z.record(z.string().min(1).max(100), z.string().max(4000))

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])
  const body = await readBody(event)
  const parsed = settingsSchema.safeParse(body)

  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid settings payload.' })
  }

  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  for (const [key, value] of Object.entries(parsed.data)) {
    await db
      .insert(siteSettings)
      .values({ settingKey: key, settingValue: value })
      .onDuplicateKeyUpdate({ set: { settingValue: value } })
  }

  return { ok: true }
})
