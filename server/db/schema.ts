import {
  mysqlTable,
  int,
  varchar,
  text,
  boolean,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/mysql-core'

/* ============================================================================
 * PUBLIC WEBSITE CMS TABLES
 * ========================================================================== */

export const siteSettings = mysqlTable('site_settings', {
  id: int('id').autoincrement().primaryKey(),
  settingKey: varchar('setting_key', { length: 100 }).notNull().unique(),
  settingValue: text('setting_value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow().notNull(),
})

export const serviceSchedules = mysqlTable('service_schedules', {
  id: int('id').autoincrement().primaryKey(),
  title: varchar('title', { length: 150 }).notNull(),
  dayLabel: varchar('day_label', { length: 80 }).notNull(),
  dayOfWeek: int('day_of_week').notNull(), // 0 = Sunday .. 6 = Saturday
  startTimes24h: varchar('start_times_24h', { length: 100 }).notNull(), // e.g. "08:00,14:00"
  eventPillText: varchar('event_pill_text', { length: 60 }).notNull(),
  scheduleRightLine1: varchar('schedule_right_line_1', { length: 60 }).notNull(),
  scheduleRightLine2: varchar('schedule_right_line_2', { length: 60 }).notNull(),
  eventDescription: text('event_description').notNull(),
  scheduleDescription: text('schedule_description').notNull(),
  showInEvents: boolean('show_in_events').default(true).notNull(),
  showInSchedule: boolean('show_in_schedule').default(true).notNull(),
  isCountdownTarget: boolean('is_countdown_target').default(false).notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
})

export const visitFaqs = mysqlTable('visit_faqs', {
  id: int('id').autoincrement().primaryKey(),
  slug: varchar('slug', { length: 80 }).notNull().unique(),
  stepNumber: varchar('step_number', { length: 10 }).notNull(),
  question: varchar('question', { length: 200 }).notNull(),
  summary: text('summary').notNull(),
  modalEyebrow: varchar('modal_eyebrow', { length: 100 }).notNull(),
  modalTitle: varchar('modal_title', { length: 200 }).notNull(),
  modalBody: text('modal_body').notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
})

export const pathwaySteps = mysqlTable('pathway_steps', {
  id: int('id').autoincrement().primaryKey(),
  stepNumber: varchar('step_number', { length: 10 }).notNull(),
  title: varchar('title', { length: 80 }).notNull(),
  description: text('description').notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
})

export const ministries = mysqlTable('ministries', {
  id: int('id').autoincrement().primaryKey(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  title: varchar('title', { length: 120 }).notNull(),
  description: text('description').notNull(),
  imageUrl: varchar('image_url', { length: 255 }).notNull(),
  imageAlt: varchar('image_alt', { length: 200 }).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
})

export const messages = mysqlTable('messages', {
  id: int('id').autoincrement().primaryKey(),
  category: varchar('category', { length: 100 }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  thumbnailUrl: varchar('thumbnail_url', { length: 255 }).notNull(),
  thumbnailAlt: varchar('thumbnail_alt', { length: 200 }).notNull(),
  externalUrl: varchar('external_url', { length: 500 }).notNull(),
  videoEmbedUrl: varchar('video_embed_url', { length: 500 }),
  speaker: varchar('speaker', { length: 120 }),
  preachedAt: varchar('preached_at', { length: 30 }),
  sortOrder: int('sort_order').default(0).notNull(),
})

export const galleryPhotos = mysqlTable('gallery_photos', {
  id: int('id').autoincrement().primaryKey(),
  caption: varchar('caption', { length: 120 }).notNull(),
  imageUrl: varchar('image_url', { length: 255 }).notNull(),
  imageAlt: varchar('image_alt', { length: 200 }).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  sortOrder: int('sort_order').default(0).notNull(),
})

export const pastors = mysqlTable('pastors', {
  id: int('id').autoincrement().primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  role: varchar('role', { length: 120 }).notNull(),
  photoUrl: varchar('photo_url', { length: 255 }).notNull(),
  bio: text('bio'),
  sortOrder: int('sort_order').default(0).notNull(),
})

export const prayerRequests = mysqlTable('prayer_requests', {
  id: int('id').autoincrement().primaryKey(),
  name: varchar('name', { length: 120 }).notNull(),
  email: varchar('email', { length: 180 }),
  requestText: text('request_text').notNull(),
  status: varchar('status', { length: 30 }).default('new').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const connectInquiries = mysqlTable('connect_inquiries', {
  id: int('id').autoincrement().primaryKey(),
  inquiryType: varchar('inquiry_type', { length: 40 }).default('connect').notNull(),
  name: varchar('name', { length: 120 }).notNull(),
  email: varchar('email', { length: 180 }),
  phone: varchar('phone', { length: 50 }),
  ministryInterest: varchar('ministry_interest', { length: 120 }),
  preferredService: varchar('preferred_service', { length: 120 }),
  notes: text('notes'),
  status: varchar('status', { length: 30 }).default('new').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

/* ============================================================================
 * RBAC STAFF USERS & 63-DAY LIFECLASS MANAGEMENT TABLES
 * ========================================================================== */

export const adminUsers = mysqlTable('admin_users', {
  id: int('id').autoincrement().primaryKey(),
  fullName: varchar('full_name', { length: 140 }).notNull(),
  email: varchar('email', { length: 180 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: varchar('role', { length: 40 }).notNull(), // system_admin | lifeclass_admin | lifeclass_coordinator | pastor
  isActive: boolean('is_active').default(true).notNull(),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const lifeclassBatches = mysqlTable('lifeclass_batches', {
  id: int('id').autoincrement().primaryKey(),
  batchCode: varchar('batch_code', { length: 40 }).notNull().unique(),
  name: varchar('name', { length: 160 }).notNull(),
  startDate: varchar('start_date', { length: 20 }).notNull(),
  encounterDate: varchar('encounter_date', { length: 20 }),
  graduationDate: varchar('graduation_date', { length: 20 }),
  meetingSchedule: varchar('meeting_schedule', { length: 120 }).default('Every Sunday · 10:30 AM').notNull(),
  coordinatorId: int('coordinator_id'),
  status: varchar('status', { length: 30 }).default('active').notNull(), // upcoming | active | completed | archived
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const lifeclassStudents = mysqlTable('lifeclass_students', {
  id: int('id').autoincrement().primaryKey(),
  batchId: int('batch_id').notNull(),
  studentCode: varchar('student_code', { length: 40 }).notNull().unique(),
  fullName: varchar('full_name', { length: 150 }).notNull(),
  gender: varchar('gender', { length: 20 }), // male | female
  email: varchar('email', { length: 180 }),
  phone: varchar('phone', { length: 50 }),
  cellLeaderName: varchar('cell_leader_name', { length: 140 }),
  invitedBy: varchar('invited_by', { length: 140 }),
  bookReceived: boolean('book_received').default(false).notNull(),
  encounterAttended: boolean('encounter_attended').default(false).notNull(),
  dateOfNewBirth: varchar('date_of_new_birth', { length: 20 }),
  baptismReady: boolean('baptism_ready').default(false).notNull(),
  baptized: boolean('baptized').default(false).notNull(),
  baptismDate: varchar('baptism_date', { length: 20 }),
  status: varchar('status', { length: 30 }).default('active').notNull(), // enrolled | active | graduated | dropped
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const lifeclassSessions = mysqlTable('lifeclass_sessions', {
  id: int('id').autoincrement().primaryKey(),
  batchId: int('batch_id').notNull(),
  sessionNumber: int('session_number').notNull(), // 1..11 (Wks 1-4, Encounter, Wks 5-9, Graduation)
  sessionType: varchar('session_type', { length: 30 }).notNull(), // weekly_class | encounter | graduation
  weekNumber: int('week_number'),
  title: varchar('title', { length: 180 }).notNull(),
  sessionDate: varchar('session_date', { length: 20 }),
  facilitator: varchar('facilitator', { length: 140 }),
  notes: text('notes'),
})

export const lifeclassAttendance = mysqlTable(
  'lifeclass_attendance',
  {
    id: int('id').autoincrement().primaryKey(),
    batchId: int('batch_id').notNull(),
    sessionId: int('session_id').notNull(),
    studentId: int('student_id').notNull(),
    status: varchar('status', { length: 20 }).default('present').notNull(), // present | late | absent | excused
    remarks: varchar('remarks', { length: 255 }),
    recordedBy: int('recorded_by'),
    recordedAt: timestamp('recorded_at').defaultNow().onUpdateNow().notNull(),
  },
  (table) => [uniqueIndex('uniq_lc_session_student').on(table.sessionId, table.studentId)],
)

export const lifeclassCurriculumDays = mysqlTable('lifeclass_curriculum_days', {
  id: int('id').autoincrement().primaryKey(),
  dayNumber: int('day_number').notNull().unique(), // 1..63
  weekNumber: int('week_number').notNull(), // 1..9
  phase: varchar('phase', { length: 30 }).notNull(), // pre_encounter | encounter | post_encounter
  weekTitle: varchar('week_title', { length: 160 }).notNull(),
  dayTitle: varchar('day_title', { length: 180 }).notNull(),
  rememberLesson: text('remember_lesson').notNull(),
  bibleReadings: varchar('bible_readings', { length: 255 }).notNull(),
  liveTheLesson: text('live_the_lesson').notNull(),
})

export const lifeclassActivities = mysqlTable('lifeclass_activities', {
  id: int('id').autoincrement().primaryKey(),
  batchId: int('batch_id').notNull(),
  weekNumber: int('week_number').default(1).notNull(),
  dayNumber: int('day_number'),
  activityType: varchar('activity_type', { length: 40 }).default('book_live_lesson').notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  instructions: text('instructions').notNull(),
  questionsJson: text('questions_json'),
  maxScore: int('max_score').default(10).notNull(),
  dueDate: varchar('due_date', { length: 20 }),
  isRequired: boolean('is_required').default(true).notNull(),
  createdBy: int('created_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})

export const lifeclassActivityRecords = mysqlTable(
  'lifeclass_activity_records',
  {
    id: int('id').autoincrement().primaryKey(),
    activityId: int('activity_id').notNull(),
    studentId: int('student_id').notNull(),
    status: varchar('status', { length: 30 }).default('pending').notNull(), // pending | submitted | checked | needs_revision
    answerText: text('answer_text'),
    score: int('score'),
    checkedBy: int('checked_by'),
    checkedAt: timestamp('checked_at'),
    remarks: text('remarks'),
  },
  (table) => [uniqueIndex('uniq_lc_activity_student').on(table.activityId, table.studentId)],
)

export const lifeclassUpdates = mysqlTable('lifeclass_updates', {
  id: int('id').autoincrement().primaryKey(),
  batchId: int('batch_id'),
  authorId: int('author_id'),
  updateType: varchar('update_type', { length: 30 }).default('system').notNull(), // milestone | attendance | activity | pastoral_note | system
  title: varchar('title', { length: 200 }).notNull(),
  body: text('body').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
})
