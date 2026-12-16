import { asc } from 'drizzle-orm'
import { getDb } from '../db'
import {
  siteSettings,
  serviceSchedules,
  visitFaqs,
  pathwaySteps,
  ministries,
  messages,
  galleryPhotos,
  pastors,
} from '../db/schema'
import {
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SERVICE_SCHEDULES,
  DEFAULT_VISIT_FAQS,
  DEFAULT_PATHWAY_STEPS,
  DEFAULT_MINISTRIES,
  DEFAULT_MESSAGES,
  DEFAULT_GALLERY_PHOTOS,
  DEFAULT_PASTORS,
} from '../db/seedData'
import type { SitePayload, SiteSettingsMap } from '../../shared/types/site'

function buildFallbackPayload(): SitePayload {
  return {
    settings: { ...DEFAULT_SITE_SETTINGS },
    schedules: DEFAULT_SERVICE_SCHEDULES.map((item, i) => ({ id: i + 1, ...item })),
    faqs: DEFAULT_VISIT_FAQS.map((item, i) => ({ id: i + 1, ...item })),
    pathway: DEFAULT_PATHWAY_STEPS.map((item, i) => ({ id: i + 1, ...item })),
    ministries: DEFAULT_MINISTRIES.map((item, i) => ({ id: i + 1, ...item })),
    messages: DEFAULT_MESSAGES.map((item, i) => ({ id: i + 1, ...item })),
    gallery: DEFAULT_GALLERY_PHOTOS.map((item, i) => ({ id: i + 1, ...item })),
    pastors: DEFAULT_PASTORS.map((item, i) => ({ id: i + 1, ...item })),
    dbConnected: false,
  }
}

export default defineEventHandler(async (event): Promise<SitePayload> => {
  const config = useRuntimeConfig(event)

  try {
    const db = getDb(config.databaseUrl)

    const [
      settingsRows,
      scheduleRows,
      faqRows,
      pathwayRows,
      ministryRows,
      messageRows,
      galleryRows,
      pastorRows,
    ] = await Promise.all([
      db.select().from(siteSettings),
      db.select().from(serviceSchedules).orderBy(asc(serviceSchedules.sortOrder), asc(serviceSchedules.id)),
      db.select().from(visitFaqs).orderBy(asc(visitFaqs.sortOrder), asc(visitFaqs.id)),
      db.select().from(pathwaySteps).orderBy(asc(pathwaySteps.sortOrder), asc(pathwaySteps.id)),
      db.select().from(ministries).orderBy(asc(ministries.sortOrder), asc(ministries.id)),
      db.select().from(messages).orderBy(asc(messages.sortOrder), asc(messages.id)),
      db.select().from(galleryPhotos).orderBy(asc(galleryPhotos.sortOrder), asc(galleryPhotos.id)),
      db.select().from(pastors).orderBy(asc(pastors.sortOrder), asc(pastors.id)),
    ])

    const mergedSettings: SiteSettingsMap = { ...DEFAULT_SITE_SETTINGS }
    for (const row of settingsRows) {
      if (row.settingKey in mergedSettings) {
        ;(mergedSettings as unknown as Record<string, string>)[row.settingKey] = row.settingValue
      }
    }

    return {
      settings: mergedSettings,
      schedules: scheduleRows.length > 0 ? scheduleRows : buildFallbackPayload().schedules,
      faqs: faqRows.length > 0 ? faqRows : buildFallbackPayload().faqs,
      pathway: pathwayRows.length > 0 ? pathwayRows : buildFallbackPayload().pathway,
      ministries: ministryRows.length > 0 ? ministryRows : buildFallbackPayload().ministries,
      messages: messageRows.length > 0 ? messageRows : buildFallbackPayload().messages,
      gallery: galleryRows.length > 0 ? galleryRows : buildFallbackPayload().gallery,
      pastors: pastorRows.length > 0 ? pastorRows : buildFallbackPayload().pastors,
      dbConnected: true,
    }
  } catch (err) {
    console.warn('[NLC /api/site] MySQL unavailable, serving default seed payload:', (err as Error)?.message)
    return buildFallbackPayload()
  }
})
