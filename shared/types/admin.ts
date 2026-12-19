export type AdminRole =
  | 'system_admin'
  | 'lifeclass_admin'
  | 'lifeclass_coordinator'
  | 'pastor'

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  system_admin: 'System Admin',
  lifeclass_admin: 'LifeClass Admin',
  lifeclass_coordinator: 'Coordinator',
  pastor: 'Pastor',
}

export interface AuthUser {
  id: number
  fullName: string
  email: string
  role: AdminRole
  isActive: boolean
}

export interface AdminUserRecord extends AuthUser {
  lastLoginAt: string | null
  createdAt: string
}

export type LifeClassBatchStatus = 'upcoming' | 'active' | 'completed' | 'archived'
export type LifeClassStudentGender = 'male' | 'female'
export type LifeClassStudentStatus = 'enrolled' | 'active' | 'graduated' | 'dropped'
export type LifeClassAttendanceStatus = 'present' | 'late' | 'absent' | 'excused'
export type LifeClassActivityRecordStatus = 'pending' | 'submitted' | 'checked' | 'needs_revision'
export type LifeClassStudentStanding = 'excellent' | 'passing' | 'at_risk' | 'ungraded'
/** The three parts of every day in the LifeClass book, in the order the book prints them. */
export type LifeClassWorkbookPart = 'devotion' | 'bible' | 'prayer'

export interface LifeClassStudentMetrics {
  sessionsAttended: number
  sessionsHeld: number
  totalSessions: number
  lateCount: number
  absentCount: number
  excusedCount: number
  attendancePercent: number | null
  activitiesChecked: number
  activitiesSubmitted: number
  totalActivities: number
  earnedScore: number
  maxPossibleScore: number
  gradePercent: number | null
  standing: LifeClassStudentStanding
}

/** One of a class's 11 dated sessions, as listed with the class itself. */
export interface LifeClassBatchSession {
  id: number
  sessionNumber: number
  sessionType: 'weekly_class' | 'encounter' | 'graduation'
  weekNumber: number | null
  title: string
  sessionDate: string | null
  hasAttendance: boolean
}

export interface LifeClassBatch {
  id: number
  batchCode: string
  name: string
  startDate: string
  encounterDate: string | null
  graduationDate: string | null
  meetingSchedule: string
  coordinatorId: number | null
  coordinatorName?: string | null
  status: LifeClassBatchStatus
  notes: string | null
  createdAt: string
  studentCount?: number
  encounterCount?: number
  baptismReadyCount?: number
  attendanceRate?: number
  attendanceRecordedCount?: number
  sessions?: LifeClassBatchSession[]
}

export interface LifeClassStudent {
  id: number
  batchId: number
  studentCode: string
  fullName: string
  gender: LifeClassStudentGender | null
  email: string | null
  phone: string | null
  cellLeaderName: string | null
  invitedBy: string | null
  bookReceived: boolean
  encounterAttended: boolean
  dateOfNewBirth: string | null
  baptismReady: boolean
  baptized: boolean
  baptismDate: string | null
  status: LifeClassStudentStatus
  notes: string | null
  createdAt: string
  metrics?: LifeClassStudentMetrics
}

export interface LifeClassStudentSessionEntry {
  sessionId: number
  sessionNumber: number
  sessionType: 'weekly_class' | 'encounter' | 'graduation'
  weekNumber: number | null
  title: string
  sessionDate: string | null
  status: LifeClassAttendanceStatus | null
  remarks: string | null
}

export interface LifeClassStudentActivityEntry {
  activityId: number
  weekNumber: number
  dayNumber: number | null
  activityType: LifeClassActivity['activityType']
  title: string
  maxScore: number
  dueDate: string | null
  status: LifeClassActivityRecordStatus
  score: number | null
  answerText: string | null
  remarks: string | null
}

export interface LifeClassStudentProgressPayload {
  student: LifeClassStudent
  metrics: LifeClassStudentMetrics
  sessions: LifeClassStudentSessionEntry[]
  activities: LifeClassStudentActivityEntry[]
}

export interface LifeClassWeekSummary {
  weekNumber: number
  weekTitle: string
  phase: 'pre_encounter' | 'encounter' | 'post_encounter'
  startDay: number
  endDay: number
  checkedCount: number
  possibleCount: number
  savedDaysCount: number
  customActivitiesCount: number
}

export interface LifeClassWeekDaySlot {
  dayNumber: number
  weekNumber: number
  dayTitle: string
  rememberLesson: string
  bibleReadings: string
  liveTheLesson: string
  activityId: number | null
  maxScore: number
}

export interface LifeClassWeekDayCheck {
  dayNumber: number
  activityId: number | null
  status: LifeClassActivityRecordStatus
  checked: boolean
  score: number | null
  answerText: string | null
  remarks: string | null
}

export interface LifeClassWeekStudentRow {
  student: LifeClassStudent
  /** Devotion, the first part of each day */
  days: LifeClassWeekDayCheck[]
  bible: LifeClassWeekDayCheck[]
  prayer: LifeClassWeekDayCheck[]
  /**
   * Parts missing because this student's week was saved before the app recorded them.
   * They stay out of the grade until someone ticks a box in them.
   */
  uncountedParts: LifeClassWorkbookPart[]
}

export interface LifeClassWeekChecksPayload {
  week: {
    weekNumber: number
    weekTitle: string
    phase: 'pre_encounter' | 'encounter' | 'post_encounter'
    startDay: number
    endDay: number
  }
  weeksSummary: LifeClassWeekSummary[]
  days: LifeClassWeekDaySlot[]
  students: LifeClassWeekStudentRow[]
  customActivities: LifeClassActivity[]
}

export interface LifeClassSession {
  id: number
  batchId: number
  sessionNumber: number
  sessionType: 'weekly_class' | 'encounter' | 'graduation'
  weekNumber: number | null
  title: string
  sessionDate: string | null
  facilitator: string | null
  notes: string | null
}

export interface LifeClassAttendanceRecord {
  id: number
  batchId: number
  sessionId: number
  studentId: number
  status: LifeClassAttendanceStatus
  remarks: string | null
  recordedBy: number | null
  recordedAt: string
}

export interface LifeClassCurriculumDay {
  id: number
  dayNumber: number
  weekNumber: number
  phase: 'pre_encounter' | 'encounter' | 'post_encounter'
  weekTitle: string
  dayTitle: string
  rememberLesson: string
  bibleReadings: string
  liveTheLesson: string
}

export interface LifeClassActivity {
  id: number
  batchId: number
  weekNumber: number
  dayNumber: number | null
  activityType:
    | 'book_live_lesson'
    | 'book_bible_reading'
    | 'book_prayer'
    | 'bible_reading'
    | 'reflection'
    | 'quiz'
    | 'encounter_prep'
    | 'baptism_checklist'
    | 'custom'
  title: string
  instructions: string
  questionsJson: string | null
  maxScore: number
  dueDate: string | null
  isRequired: boolean
  createdBy: number | null
  createdByName?: string | null
  createdAt: string
  checkedCount?: number
  submittedCount?: number
  totalStudents?: number
}

export interface LifeClassActivityRecord {
  id: number
  activityId: number
  studentId: number
  status: LifeClassActivityRecordStatus
  answerText: string | null
  score: number | null
  checkedBy: number | null
  checkedAt: string | null
  remarks: string | null
}

export interface LifeClassUpdateItem {
  id: number
  batchId: number | null
  batchName?: string | null
  authorId: number | null
  authorName: string | null
  authorRole: string | null
  updateType: 'milestone' | 'attendance' | 'activity' | 'pastoral_note' | 'system'
  title: string
  body: string
  createdAt: string
}

export interface LifeClassAttentionItem {
  studentId: number
  batchId: number
  studentName: string
  studentCode: string
  cellLeaderName: string | null
  reasons: string[]
  gradePercent: number | null
  absentCount: number
  bookReceived: boolean
}

export interface LifeClassOverviewPayload {
  summary: {
    totalBatches: number
    activeBatches: number
    totalStudents: number
    encounterAttended: number
    baptismReady: number
    baptizedCount: number
    overallAttendanceRate: number
    totalActivities: number
    activityCompletionRate: number
  }
  batches: LifeClassBatch[]
  recentUpdates: LifeClassUpdateItem[]
  attentionItems?: LifeClassAttentionItem[]
}
