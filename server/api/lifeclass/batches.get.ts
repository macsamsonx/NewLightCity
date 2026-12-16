import { desc, inArray } from 'drizzle-orm'
import { requireRoles } from '../../utils/auth'
import { getDb } from '../../db'
import { adminUsers, lifeclassBatches, lifeclassStudents } from '../../db/schema'

export default defineEventHandler(async (event) => {
  await requireRoles(event, ['lifeclass_admin', 'lifeclass_coordinator', 'pastor'])
  const config = useRuntimeConfig(event)
  const db = getDb(config.databaseUrl)

  const [batches, students, coordinators] = await Promise.all([
    db.select().from(lifeclassBatches).orderBy(desc(lifeclassBatches.id)),
    db.select({ id: lifeclassStudents.id, batchId: lifeclassStudents.batchId }).from(lifeclassStudents),
    db
      .select({
        id: adminUsers.id,
        fullName: adminUsers.fullName,
        email: adminUsers.email,
        role: adminUsers.role,
      })
      .from(adminUsers)
      .where(inArray(adminUsers.role, ['lifeclass_coordinator', 'lifeclass_admin'])),
  ])

  const coordMap = new Map(coordinators.map((c) => [c.id, c.fullName]))
  const countMap = new Map<number, number>()
  for (const s of students) {
    countMap.set(s.batchId, (countMap.get(s.batchId) || 0) + 1)
  }

  return {
    batches: batches.map((b) => ({
      ...b,
      coordinatorName: b.coordinatorId ? coordMap.get(b.coordinatorId) || null : null,
      studentCount: countMap.get(b.id) || 0,
    })),
    coordinators,
  }
})
