import { desc } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { prayerRequests, connectInquiries } from '../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['system_admin'])
  const config = useRuntimeConfig(event)

  try {
    const db = getDb(config.databaseUrl)
    const [prayers, inquiries] = await Promise.all([
      db.select().from(prayerRequests).orderBy(desc(prayerRequests.createdAt), desc(prayerRequests.id)),
      db.select().from(connectInquiries).orderBy(desc(connectInquiries.createdAt), desc(connectInquiries.id)),
    ])

    return {
      prayers,
      inquiries,
      dbConnected: true,
    }
  } catch (err) {
    console.warn('[NLC /api/admin/submissions] MySQL unavailable:', (err as Error)?.message)
    return {
      prayers: [],
      inquiries: [],
      dbConnected: false,
    }
  }
})
