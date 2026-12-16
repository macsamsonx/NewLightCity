export interface SiteSettingsMap {
  churchName: string
  announcementText: string
  phoneDisplay: string
  phoneHref: string
  email: string
  addressLine1: string
  addressLine2: string
  facebookUrl: string
  googleMapsShareUrl: string
  googleMapsEmbedUrl: string
  heroEyebrow: string
  heroTitlePrefix: string
  heroTitleAccent: string
  heroCopy: string
  heroImageUrl: string
  firstVisitEyebrow: string
  firstVisitHeadline: string
  firstVisitLead: string
  missionEyebrow: string
  missionHeadlinePrefix: string
  missionHeadlineAccent: string
  missionHeadlineSuffix: string
  missionLead1: string
  missionLead2: string
  ministriesEyebrow: string
  ministriesHeadline: string
  messagesEyebrow: string
  messagesHeadline: string
  eventsEyebrow: string
  eventsHeadline: string
  galleryEyebrow: string
  galleryHeadline: string
  pastorsEyebrow: string
  pastorsHeadline: string
  pastorsQuote: string
  scheduleEyebrow: string
  scheduleHeadline: string
  scheduleLead: string
  visitEyebrow: string
  visitHeadline: string
  visitCopy: string
  connectEyebrow: string
  connectHeadline: string
  footerTagline: string
  footerMotto: string
}

export interface ServiceScheduleItem {
  id: number
  title: string
  dayLabel: string
  dayOfWeek: number
  startTimes24h: string
  eventPillText: string
  scheduleRightLine1: string
  scheduleRightLine2: string
  eventDescription: string
  scheduleDescription: string
  showInEvents: boolean
  showInSchedule: boolean
  isCountdownTarget: boolean
  sortOrder: number
}

export interface VisitFaqItem {
  id: number
  slug: string
  stepNumber: string
  question: string
  summary: string
  modalEyebrow: string
  modalTitle: string
  modalBody: string
  sortOrder: number
}

export interface PathwayStepItem {
  id: number
  stepNumber: string
  title: string
  description: string
  sortOrder: number
}

export interface MinistryItem {
  id: number
  slug: string
  title: string
  description: string
  imageUrl: string
  imageAlt: string
  isFeatured: boolean
  sortOrder: number
}

export interface MessageItem {
  id: number
  category: string
  title: string
  description: string
  thumbnailUrl: string
  thumbnailAlt: string
  externalUrl: string
  videoEmbedUrl: string | null
  speaker: string | null
  preachedAt: string | null
  sortOrder: number
}

export interface GalleryPhotoItem {
  id: number
  caption: string
  imageUrl: string
  imageAlt: string
  isFeatured: boolean
  sortOrder: number
}

export interface PastorItem {
  id: number
  name: string
  role: string
  photoUrl: string
  bio: string | null
  sortOrder: number
}

export interface PrayerRequestRecord {
  id: number
  name: string
  email: string | null
  requestText: string
  status: string
  createdAt: string
}

export interface ConnectInquiryRecord {
  id: number
  inquiryType: string
  name: string
  email: string | null
  phone: string | null
  ministryInterest: string | null
  preferredService: string | null
  notes: string | null
  status: string
  createdAt: string
}

export interface SitePayload {
  settings: SiteSettingsMap
  schedules: ServiceScheduleItem[]
  faqs: VisitFaqItem[]
  pathway: PathwayStepItem[]
  ministries: MinistryItem[]
  messages: MessageItem[]
  gallery: GalleryPhotoItem[]
  pastors: PastorItem[]
  dbConnected: boolean
}
