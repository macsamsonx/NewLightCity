import 'dotenv/config'
import { count, eq } from 'drizzle-orm'
import { getDb, closeDb } from './index'
import {
  siteSettings,
  serviceSchedules,
  visitFaqs,
  pathwaySteps,
  ministries,
  messages,
  galleryPhotos,
  pastors,
  adminUsers,
  lifeclassCurriculumDays,
} from './schema'
import {
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SERVICE_SCHEDULES,
  DEFAULT_VISIT_FAQS,
  DEFAULT_PATHWAY_STEPS,
  DEFAULT_MINISTRIES,
  DEFAULT_MESSAGES,
  DEFAULT_GALLERY_PHOTOS,
  DEFAULT_PASTORS,
} from './seedData'
import { LIFECLASS_63_DAYS } from './lifeclassCurriculumSeed'
import { hashPassword } from '../utils/password'

async function seed() {
  const db = getDb()

  // 1. Upsert site settings
  for (const [key, value] of Object.entries(DEFAULT_SITE_SETTINGS)) {
    await db
      .insert(siteSettings)
      .values({ settingKey: key, settingValue: value })
      .onDuplicateKeyUpdate({ set: { settingValue: value } })
  }
  console.log(`[OK] site_settings synced (${Object.keys(DEFAULT_SITE_SETTINGS).length} keys)`)

  // 2. Seed public website tables if empty
  const [{ value: schedulesCount }] = await db.select({ value: count() }).from(serviceSchedules)
  if (schedulesCount === 0) {
    await db.insert(serviceSchedules).values(DEFAULT_SERVICE_SCHEDULES)
    console.log(`[OK] service_schedules seeded (${DEFAULT_SERVICE_SCHEDULES.length} rows)`)
  } else {
    console.log(`[SKIP] service_schedules already has ${schedulesCount} rows`)
  }

  const [{ value: faqsCount }] = await db.select({ value: count() }).from(visitFaqs)
  if (faqsCount === 0) {
    await db.insert(visitFaqs).values(DEFAULT_VISIT_FAQS)
    console.log(`[OK] visit_faqs seeded (${DEFAULT_VISIT_FAQS.length} rows)`)
  } else {
    console.log(`[SKIP] visit_faqs already has ${faqsCount} rows`)
  }

  const [{ value: pathwayCount }] = await db.select({ value: count() }).from(pathwaySteps)
  if (pathwayCount === 0) {
    await db.insert(pathwaySteps).values(DEFAULT_PATHWAY_STEPS)
    console.log(`[OK] pathway_steps seeded (${DEFAULT_PATHWAY_STEPS.length} rows)`)
  } else {
    console.log(`[SKIP] pathway_steps already has ${pathwayCount} rows`)
  }

  const [{ value: ministriesCount }] = await db.select({ value: count() }).from(ministries)
  if (ministriesCount === 0) {
    await db.insert(ministries).values(DEFAULT_MINISTRIES)
    console.log(`[OK] ministries seeded (${DEFAULT_MINISTRIES.length} rows)`)
  } else {
    console.log(`[SKIP] ministries already has ${ministriesCount} rows`)
  }

  const [{ value: messagesCount }] = await db.select({ value: count() }).from(messages)
  if (messagesCount === 0) {
    await db.insert(messages).values(DEFAULT_MESSAGES)
    console.log(`[OK] messages seeded (${DEFAULT_MESSAGES.length} rows)`)
  } else {
    console.log(`[SKIP] messages already has ${messagesCount} rows`)
  }

  const [{ value: galleryCount }] = await db.select({ value: count() }).from(galleryPhotos)
  if (galleryCount === 0) {
    await db.insert(galleryPhotos).values(DEFAULT_GALLERY_PHOTOS)
    console.log(`[OK] gallery_photos seeded (${DEFAULT_GALLERY_PHOTOS.length} rows)`)
  } else {
    console.log(`[SKIP] gallery_photos already has ${galleryCount} rows`)
  }

  const [{ value: pastorsCount }] = await db.select({ value: count() }).from(pastors)
  if (pastorsCount === 0) {
    await db.insert(pastors).values(DEFAULT_PASTORS)
    console.log(`[OK] pastors seeded (${DEFAULT_PASTORS.length} rows)`)
  } else {
    console.log(`[SKIP] pastors already has ${pastorsCount} rows`)
  }

  // 3. Seed RBAC initial staff accounts (only if email does not exist yet)
  const initialUsers = [
    {
      fullName: 'System Administrator',
      email: 'sysadmin@newlightcity.org',
      password: process.env.SEED_SYSADMIN_PASSWORD || 'SysAdmin@2026',
      role: 'system_admin',
    },
    {
      fullName: 'LifeClass Director',
      email: 'lifeclass@newlightcity.org',
      password: process.env.SEED_LIFECLASS_PASSWORD || 'LifeClass@2026',
      role: 'lifeclass_admin',
    },
    {
      fullName: 'LifeClass Coordinator',
      email: 'coordinator@newlightcity.org',
      password: process.env.SEED_COORDINATOR_PASSWORD || 'Coordinator@2026',
      role: 'lifeclass_coordinator',
    },
    {
      fullName: 'Pastor Gideon Lopez',
      email: 'pastor@newlightcity.org',
      password: process.env.SEED_PASTOR_PASSWORD || 'Pastor@2026',
      role: 'pastor',
    },
  ]

  let insertedUsers = 0
  for (const u of initialUsers) {
    const existing = await db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(eq(adminUsers.email, u.email))
      .limit(1)
    if (existing.length === 0) {
      await db.insert(adminUsers).values({
        fullName: u.fullName,
        email: u.email,
        passwordHash: hashPassword(u.password),
        role: u.role,
        isActive: true,
      })
      insertedUsers++
    }
  }
  console.log(`[OK] admin_users checked (${insertedUsers} newly seeded, 4 RBAC roles ready)`)

  // 4. Upsert all 63 days of the LifeClass Student Book curriculum
  for (const day of LIFECLASS_63_DAYS) {
    await db
      .insert(lifeclassCurriculumDays)
      .values(day)
      .onDuplicateKeyUpdate({
        set: {
          weekNumber: day.weekNumber,
          phase: day.phase,
          weekTitle: day.weekTitle,
          dayTitle: day.dayTitle,
          rememberLesson: day.rememberLesson,
          bibleReadings: day.bibleReadings,
          liveTheLesson: day.liveTheLesson,
        },
      })
  }
  console.log(`[OK] lifeclass_curriculum_days synced (${LIFECLASS_63_DAYS.length} daily lessons)`)

  await closeDb()
  console.log('\nDatabase seed complete.')
}

seed().catch(async (err) => {
  console.error('Seed failed:', err)
  await closeDb()
  process.exit(1)
})
