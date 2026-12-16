<script setup lang="ts">
import {
  ADMIN_ROLE_LABELS,
  type AdminRole,
  type LifeClassBatch,
  type LifeClassOverviewPayload,
} from '../../../shared/types/admin'

const props = defineProps<{
  overview: LifeClassOverviewPayload | null
  activeBatchId: number | null
  userName: string
  userRole: AdminRole
  canManageBatches: boolean
}>()

const emit = defineEmits<{
  'select-batch': [batchId: number]
  'open-tab': [tab: 'batches' | 'students' | 'attendance' | 'activities' | 'curriculum']
  refresh: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
}>()

// Toggle to true later if you want to re-enable Team Notes & Recent Activity feed
const SHOW_UPDATES_PANEL = false

const updateBatchId = ref<number | ''>(props.activeBatchId || '')
const updateTitle = ref('')
const updateBody = ref('')
const posting = ref(false)
const updateFilter = ref<'highlights' | 'notes' | 'all'>('highlights')
const showAllUpdates = ref(false)
const noteTitleInput = ref<HTMLInputElement | null>(null)

watch(
  () => props.activeBatchId,
  (val) => {
    if (val) updateBatchId.value = val
  },
)

const isPastor = computed(() => props.userRole === 'pastor')

const currentBatch = computed(() => {
  const list = props.overview?.batches || []
  return list.find((b) => b.id === props.activeBatchId) || list[0] || null
})

const otherBatches = computed(() => {
  const list = props.overview?.batches || []
  if (!currentBatch.value) return list
  return list.filter((b) => b.id !== currentBatch.value!.id)
})

const attentionForBatch = computed(() => {
  const items = props.overview?.attentionItems || []
  if (!currentBatch.value) return items
  return items.filter((i) => i.batchId === currentBatch.value!.id)
})

const filteredUpdates = computed(() => {
  const all = props.overview?.recentUpdates || []
  if (updateFilter.value === 'notes') {
    return all.filter((u) => u.updateType === 'pastoral_note' || u.updateType === 'milestone')
  }
  if (updateFilter.value === 'highlights') {
    // Hide noisy individual "Activity Assigned" system lines in Highlights view
    return all.filter((u) => !u.title.startsWith('Activity Assigned'))
  }
  return all
})

const visibleUpdates = computed(() =>
  showAllUpdates.value ? filteredUpdates.value : filteredUpdates.value.slice(0, 5),
)

const quickActions = computed(() => {
  if (isPastor.value) {
    return [
      {
        id: 'students' as const,
        icon: 'students',
        title: 'View Student Progress',
        desc: 'Check attendance, grades & follow-up',
      },
      {
        id: 'attendance' as const,
        icon: 'attendance',
        title: 'Review Attendance',
        desc: 'See weekly & Encounter participation',
      },
      {
        id: 'activities' as const,
        icon: 'workbooks',
        title: 'Review Workbooks',
        desc: 'Check weekly 63-day book completion',
      },
      {
        id: 'curriculum' as const,
        icon: 'book',
        title: '63-Day Book Guide',
        desc: 'Browse all 63 daily devotional lessons',
      },
    ]
  }

  return [
    {
      id: 'attendance' as const,
      icon: 'attendance',
      title: 'Take Attendance',
      desc: 'Mark who attended class this week',
    },
    {
      id: 'activities' as const,
      icon: 'workbooks',
      title: 'Check Workbooks',
      desc: 'Check off this week’s 7 daily lessons',
    },
    {
      id: 'students' as const,
      icon: 'students',
      title: 'Manage Students',
      desc: 'Add students, see grades & milestones',
    },
    props.canManageBatches
      ? {
          id: 'batches' as const,
          icon: 'batches',
          title: 'Classes & Batches',
          desc: 'Start a new class or switch batches',
        }
      : {
          id: 'curriculum' as const,
          icon: 'book',
          title: '63-Day Book Guide',
          desc: 'Browse all 63 daily lessons',
        },
  ]
})

function handleQuickAction(id: 'students' | 'attendance' | 'activities' | 'batches' | 'curriculum' | 'note') {
  if (id === 'note') {
    noteTitleInput.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => noteTitleInput.value?.focus(), 250)
    return
  }
  emit('open-tab', id)
}

async function postUpdate() {
  posting.value = true
  try {
    await $fetch('/api/lifeclass/updates', {
      method: 'POST',
      body: {
        batchId: updateBatchId.value ? Number(updateBatchId.value) : null,
        title: updateTitle.value,
        body: updateBody.value,
      },
    })
    updateTitle.value = ''
    updateBody.value = ''
    emit('notice', {
      type: 'success',
      text: isPastor.value ? 'Pastoral note posted to the team feed.' : 'Update posted.',
    })
    emit('refresh')
  } catch (err: unknown) {
    emit('notice', {
      type: 'error',
      text:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Failed to post update.',
    })
  } finally {
    posting.value = false
  }
}

function formatFriendlyDate(iso: string | null | undefined): string {
  if (!iso) return 'Not set'
  const dt = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTimestamp(iso: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function friendlyUpdateLabel(type: string): string {
  if (type === 'pastoral_note') return 'Pastoral Note'
  if (type === 'milestone') return 'Milestone'
  if (type === 'attendance') return 'Attendance'
  if (type === 'activity') return 'Workbook'
  return 'Update'
}

function updateBadgeClass(type: string): string {
  if (type === 'pastoral_note') return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
  if (type === 'milestone') return 'border-brand/45 bg-brand/15 text-brand'
  if (type === 'attendance') return 'border-sky-400/40 bg-sky-500/15 text-sky-300'
  if (type === 'activity') return 'border-amber-400/40 bg-amber-500/15 text-amber-300'
  return 'border-white/20 bg-white/10 text-white/75'
}

function batchStatusClass(status: LifeClassBatch['status']): string {
  if (status === 'active') return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
  if (status === 'upcoming') return 'border-sky-400/40 bg-sky-500/15 text-sky-300'
  if (status === 'completed') return 'border-brand/45 bg-brand/15 text-brand'
  return 'border-white/20 bg-white/10 text-white/55'
}

function formatRole(role: string | null): string {
  if (!role) return 'System'
  return ADMIN_ROLE_LABELS[role as AdminRole] || role
}

const currentAttendanceRate = computed<number | null>(() => {
  const b = currentBatch.value
  if (!b) return null
  if ((b.attendanceRecordedCount ?? 0) === 0) return null
  return b.attendanceRate ?? 0
})

function attendanceTextClass(rate: number | null): string {
  if (rate === null) return 'text-white/55'
  if (rate >= 80) return 'text-emerald-300'
  if (rate >= 60) return 'text-amber-300'
  return 'text-red-300'
}

function attendanceBadgeClass(rate: number | null): string {
  if (rate === null) return 'border-white/15 bg-white/8 text-white/55'
  if (rate >= 80) return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (rate >= 60) return 'border-amber-400/45 bg-amber-500/15 text-amber-300'
  return 'border-red-500/45 bg-red-500/15 text-red-300'
}

function attendanceBarClass(rate: number | null): string {
  if (rate === null) return 'bg-white/15'
  if (rate >= 80) return 'bg-emerald-500'
  if (rate >= 60) return 'bg-amber-500'
  return 'bg-red-500'
}

function attendanceStatusLabel(rate: number | null): string {
  if (rate === null) return 'No Data'
  if (rate >= 80) return 'Good'
  if (rate >= 60) return 'Fair'
  return 'Low'
}
</script>

<template>
  <div class="space-y-7">
    <!-- 1. WARM WELCOME BANNER -->
    <section class="rounded-[6px] border border-brand/35 bg-[#15120d] p-6">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p class="text-xs font-extrabold uppercase tracking-[0.16em] text-brand">
            {{ isPastor ? 'Pastoral Oversight' : 'Welcome Back' }}
          </p>
          <h2 class="mt-1 text-2xl font-extrabold tracking-tight text-white">
            Hello, {{ userName }}!
          </h2>
          <p class="mt-1.5 max-w-2xl text-sm leading-relaxed text-white/70">
            <template v-if="currentBatch">
              You are currently viewing
              <strong class="text-white">{{ currentBatch.name }}</strong>
              ({{ currentBatch.meetingSchedule }}).
              {{
                isPastor
                  ? 'Here is how our students are progressing across attendance, workbooks, Encounter, and Water Baptism.'
                  : 'Choose one of the quick tasks below to take attendance, check workbooks, or manage students.'
              }}
            </template>
            <template v-else>
              No LifeClass batch has been created yet. Start your first 63-day class to enroll
              students and track attendance.
            </template>
          </p>
        </div>

        <div v-if="currentBatch" class="flex flex-wrap items-center gap-2">
          <span
            :class="[
              'rounded-[4px] border px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.12em]',
              batchStatusClass(currentBatch.status),
            ]"
          >
            {{ currentBatch.status }}
          </span>
          <button
            type="button"
            class="rounded-[4px] border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-bold text-white/80 hover:border-brand hover:text-brand cursor-pointer"
            @click="emit('open-tab', 'batches')"
          >
            All Classes ({{ overview?.batches.length || 0 }})
          </button>
        </div>
      </div>
    </section>

    <!-- 2. "WHAT WOULD YOU LIKE TO DO?" — 4 BIG 1-CLICK ACTION CARDS -->
    <section class="space-y-3">
      <h3 class="text-xs font-extrabold uppercase tracking-[0.16em] text-white/55">
        What would you like to do today?
      </h3>
      <div class="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <button
          v-for="act in quickActions"
          :key="act.id"
          type="button"
          class="group flex items-start gap-3.5 rounded-[6px] border border-white/10 bg-[#111111] p-4 text-left transition hover:border-brand cursor-pointer"
          @click="handleQuickAction(act.id)"
        >
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] border border-brand/35 bg-brand/15 text-brand transition group-hover:bg-brand group-hover:text-ink"
            aria-hidden="true"
          >
            <svg v-if="act.icon === 'attendance'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
              <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <path d="m9 14 2 2 4-4" />
            </svg>
            <svg v-else-if="act.icon === 'workbooks'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
              <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <svg v-else-if="act.icon === 'students'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" x2="19" y1="8" y2="14" />
              <line x1="22" x2="16" y1="11" y2="11" />
            </svg>
            <svg v-else-if="act.icon === 'batches'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
              <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
              <line x1="16" x2="16" y1="2" y2="6" />
              <line x1="8" x2="8" y1="2" y2="6" />
              <line x1="3" x2="21" y1="10" y2="10" />
            </svg>
            <svg v-else-if="act.icon === 'note'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </span>

          <div class="min-w-0">
            <p class="text-sm font-extrabold text-white group-hover:text-brand">
              {{ act.title }} →
            </p>
            <p class="mt-0.5 text-xs leading-snug text-white/55">{{ act.desc }}</p>
          </div>
        </button>
      </div>
    </section>

    <!-- 3. 4 FRIENDLY PLAIN-ENGLISH SUMMARY CARDS -->
    <section v-if="currentBatch" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
        <p class="text-xs font-bold text-white/55">Students Enrolled</p>
        <p class="mt-1.5 text-3xl font-extrabold tracking-tight text-white">
          {{ currentBatch.studentCount ?? 0 }}
        </p>
        <p class="mt-1 text-xs text-white/45">In {{ currentBatch.name }}</p>
      </div>

      <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs font-bold text-white/55">Class Attendance</p>
          <span
            :class="[
              'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em]',
              attendanceBadgeClass(currentAttendanceRate),
            ]"
          >
            {{ attendanceStatusLabel(currentAttendanceRate) }}
          </span>
        </div>
        <p
          :class="[
            'mt-1.5 text-3xl font-extrabold tracking-tight',
            attendanceTextClass(currentAttendanceRate),
          ]"
        >
          {{ currentAttendanceRate !== null ? `${currentAttendanceRate}%` : '—' }}
        </p>
        <div class="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-white/10">
          <div
            :class="['h-full transition-all', attendanceBarClass(currentAttendanceRate)]"
            :style="{ width: `${currentAttendanceRate ?? 0}%` }"
          />
        </div>
        <p class="mt-1.5 text-xs text-white/45">
          {{ currentAttendanceRate !== null ? 'Average present or late' : 'No sessions recorded yet' }}
        </p>
      </div>

      <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
        <p class="text-xs font-bold text-white/55">Encounter Weekend</p>
        <p
          :class="[
            'mt-1.5 text-3xl font-extrabold tracking-tight',
            (currentBatch.encounterCount ?? 0) > 0 ? 'text-emerald-300' : 'text-white',
          ]"
        >
          {{ currentBatch.encounterCount ?? 0 }}
          <span class="text-base font-bold text-white/45">
            / {{ currentBatch.studentCount ?? 0 }}
          </span>
        </p>
        <p class="mt-1 text-xs text-white/45">
          Scheduled {{ formatFriendlyDate(currentBatch.encounterDate) }}
        </p>
      </div>

      <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
        <p class="text-xs font-bold text-white/55">Water Baptism Ready</p>
        <p
          :class="[
            'mt-1.5 text-3xl font-extrabold tracking-tight',
            (currentBatch.baptismReadyCount ?? 0) > 0 ? 'text-emerald-300' : 'text-white',
          ]"
        >
          {{ currentBatch.baptismReadyCount ?? 0 }}
          <span class="text-base font-bold text-white/45">
            / {{ currentBatch.studentCount ?? 0 }}
          </span>
        </p>
        <p class="mt-1 text-xs text-white/45">
          Graduation {{ formatFriendlyDate(currentBatch.graduationDate) }}
        </p>
      </div>
    </section>

    <!-- EMPTY ONBOARDING GUIDE WHEN NO BATCHES EXIST -->
    <section
      v-if="(overview?.batches.length || 0) === 0"
      class="rounded-[6px] border border-dashed border-brand/45 bg-[#111111] p-7"
    >
      <h3 class="text-lg font-extrabold text-white">How to get started in 4 simple steps</h3>
      <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
          <p class="text-xs font-extrabold text-brand">Step 1 · Create a Class</p>
          <p class="mt-1 text-xs text-white/65">Set your start date and meeting time.</p>
        </div>
        <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
          <p class="text-xs font-extrabold text-brand">Step 2 · Add Students</p>
          <p class="mt-1 text-xs text-white/65">Enroll students and assign their cell leaders.</p>
        </div>
        <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
          <p class="text-xs font-extrabold text-brand">Step 3 · Take Attendance</p>
          <p class="mt-1 text-xs text-white/65">Mark who attends class each Sunday.</p>
        </div>
        <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
          <p class="text-xs font-extrabold text-brand">Step 4 · Check Workbooks</p>
          <p class="mt-1 text-xs text-white/65">Check off the 7 daily lessons each week.</p>
        </div>
      </div>
      <button
        v-if="canManageBatches"
        type="button"
        class="mt-5 rounded-[4px] bg-brand px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
        @click="emit('open-tab', 'batches')"
      >
        Create Your First LifeClass Batch →
      </button>
    </section>

    <!-- 4. FULL-WIDTH JOURNEY & PASTORAL FOLLOW-UP (CLEAN BALANCED LAYOUT) -->
    <div
      v-if="currentBatch"
      :class="SHOW_UPDATES_PANEL ? 'grid gap-6 lg:grid-cols-[1.15fr_0.85fr]' : 'space-y-6'"
    >
      <!-- PRIMARY COLUMN: Visual 63-Day Journey + Students Needing Follow-Up -->
      <div class="space-y-6">
        <!-- Visual 3-Stage 63-Day Journey Card -->
        <section class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                63-Day Journey Timeline
              </p>
              <h3 class="mt-0.5 text-base font-extrabold text-white">{{ currentBatch.name }}</h3>
            </div>
            <span class="text-xs text-white/50">
              Coordinator: {{ currentBatch.coordinatorName || 'Unassigned' }}
            </span>
          </div>

          <div class="mt-5 grid gap-3 sm:grid-cols-3">
            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-[4px] bg-brand text-[11px] font-extrabold text-ink">
                1
              </span>
              <p class="mt-2.5 text-xs font-extrabold text-white">Pre-Encounter</p>
              <p class="mt-0.5 text-[11px] text-white/55">Weeks 1 to 4 (Days 1–28)</p>
              <p class="mt-2 text-xs font-bold text-brand">
                Starts {{ formatFriendlyDate(currentBatch.startDate) }}
              </p>
            </div>

            <div class="rounded-[4px] border border-brand/40 bg-[#15120d] p-4">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-[4px] bg-brand text-[11px] font-extrabold text-ink">
                2
              </span>
              <p class="mt-2.5 text-xs font-extrabold text-white">Encounter Weekend</p>
              <p class="mt-0.5 text-[11px] text-white/55">Date of New Birth</p>
              <p class="mt-2 text-xs font-bold text-brand">
                {{ formatFriendlyDate(currentBatch.encounterDate) }}
              </p>
            </div>

            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <span class="inline-flex h-6 w-6 items-center justify-center rounded-[4px] bg-emerald-500/20 text-[11px] font-extrabold text-emerald-300">
                3
              </span>
              <p class="mt-2.5 text-xs font-extrabold text-white">Graduation &amp; Baptism</p>
              <p class="mt-0.5 text-[11px] text-white/55">Weeks 5 to 9 (Days 29–63)</p>
              <p class="mt-2 text-xs font-bold text-emerald-300">
                {{ formatFriendlyDate(currentBatch.graduationDate) }}
              </p>
            </div>
          </div>
        </section>

        <!-- Students Needing Follow-Up Card -->
        <section class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                Pastoral Care &amp; Follow-Up
              </p>
              <h3 class="mt-0.5 text-base font-extrabold text-white">
                Students Needing Attention ({{ attentionForBatch.length }})
              </h3>
            </div>
            <button
              type="button"
              class="text-xs font-extrabold text-brand hover:underline cursor-pointer"
              @click="emit('open-tab', 'students')"
            >
              View All Students →
            </button>
          </div>

          <div
            v-if="(currentBatch.studentCount ?? 0) === 0"
            class="mt-4 rounded-[4px] border border-white/10 bg-black/40 p-4 text-xs text-white/60"
          >
            No students enrolled in {{ currentBatch.name }} yet.
          </div>

          <div
            v-else-if="attentionForBatch.length === 0"
            class="mt-4 flex items-center gap-3 rounded-[4px] border border-emerald-500/35 bg-emerald-500/10 p-4"
          >
            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] bg-emerald-500/20 text-sm font-extrabold text-emerald-300">
              ✓
            </span>
            <div>
              <p class="text-sm font-extrabold text-emerald-300">
                Everyone in {{ currentBatch.name }} is on track!
              </p>
              <p class="text-xs text-white/65">
                All students have their books, good attendance, and passing workbook progress.
              </p>
            </div>
          </div>

          <div v-else class="mt-4 space-y-2.5">
            <div
              v-for="item in attentionForBatch"
              :key="item.studentId"
              class="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-amber-500/35 bg-black/40 p-3.5"
            >
              <div>
                <p class="text-sm font-extrabold text-white">{{ item.studentName }}</p>
                <p class="text-[11px] text-white/50">
                  Cell Leader: {{ item.cellLeaderName || 'Unassigned' }}
                </p>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="reason in item.reasons"
                  :key="reason"
                  class="rounded-[4px] border border-red-500/35 bg-red-500/10 px-2 py-0.5 text-[10px] font-extrabold text-red-300"
                >
                  {{ reason }}
                </span>
              </div>
            </div>
          </div>
        </section>

        <!-- Other Classes (Only shown when more than 1 batch exists) -->
        <section
          v-if="otherBatches.length > 0"
          class="rounded-[6px] border border-white/10 bg-[#111111] p-5"
        >
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-extrabold text-white">
              Other LifeClass Batches ({{ otherBatches.length }})
            </h3>
            <button
              type="button"
              class="text-xs font-extrabold text-brand hover:underline cursor-pointer"
              @click="emit('open-tab', 'batches')"
            >
              Manage All →
            </button>
          </div>
          <div class="mt-3 space-y-2.5">
            <div
              v-for="b in otherBatches"
              :key="b.id"
              class="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-white/10 bg-black/40 p-3.5"
            >
              <div>
                <div class="flex items-center gap-2">
                  <span class="text-sm font-extrabold text-white">{{ b.name }}</span>
                  <span
                    :class="[
                      'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
                      batchStatusClass(b.status),
                    ]"
                  >
                    {{ b.status }}
                  </span>
                </div>
                <p class="mt-0.5 text-[11px] text-white/50">
                  {{ b.studentCount ?? 0 }} students · Starts {{ formatFriendlyDate(b.startDate) }}
                </p>
              </div>
              <button
                type="button"
                class="rounded-[4px] border border-white/15 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/80 hover:border-brand hover:text-brand cursor-pointer"
                @click="emit('select-batch', b.id)"
              >
                Switch Batch
              </button>
            </div>
          </div>
        </section>
      </div>

      <!-- RIGHT COLUMN: Simple Note Composer + Decluttered Updates Feed (Hidden for now) -->
      <div v-if="SHOW_UPDATES_PANEL" class="space-y-6">
        <form
          class="space-y-3.5 rounded-[6px] border border-white/10 bg-[#111111] p-5"
          @submit.prevent="postUpdate"
        >
          <div>
            <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
              {{ isPastor ? 'Pastoral Encouragement' : 'Team Notes' }}
            </p>
            <h3 class="mt-0.5 text-base font-extrabold text-white">
              {{ isPastor ? 'Write a Pastoral Note' : 'Share a Quick Update' }}
            </h3>
            <p class="mt-0.5 text-xs text-white/55">
              {{
                isPastor
                  ? 'Encourage your coordinators and share prayer focus for this class.'
                  : 'Post a reminder, prayer request, or class announcement for pastors and leaders.'
              }}
            </p>
          </div>

          <select
            v-model="updateBatchId"
            class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
          >
            <option value="">All Classes (General Note)</option>
            <option v-for="b in overview?.batches || []" :key="b.id" :value="b.id">
              {{ b.name }}
            </option>
          </select>

          <input
            ref="noteTitleInput"
            v-model="updateTitle"
            type="text"
            :placeholder="isPastor ? 'e.g. Praying for Sunday class!' : 'Short title (e.g. Encounter reminder)'"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
          />

          <textarea
            v-model="updateBody"
            rows="3"
            :placeholder="isPastor ? 'Write your message for leaders and students...' : 'Write your update here...'"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
          />

          <button
            type="submit"
            :disabled="posting"
            class="w-full rounded-[4px] bg-brand py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          >
            {{ posting ? 'Posting...' : isPastor ? 'Send Pastoral Note →' : 'Post Update →' }}
          </button>
        </form>

        <!-- Clean Filterable Updates Feed -->
        <section class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-extrabold text-white">Recent Activity &amp; Notes</h3>
            <div class="inline-flex rounded-[4px] border border-white/15 bg-black/40 p-0.5">
              <button
                v-for="f in ([
                  { id: 'highlights', label: 'Highlights' },
                  { id: 'notes', label: 'Notes' },
                  { id: 'all', label: 'All' },
                ] as const)"
                :key="f.id"
                type="button"
                :class="[
                  'rounded-[3px] px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] cursor-pointer',
                  updateFilter === f.id
                    ? 'bg-brand text-ink'
                    : 'text-white/60 hover:text-white',
                ]"
                @click="
                  updateFilter = f.id;
                  showAllUpdates = false
                "
              >
                {{ f.label }}
              </button>
            </div>
          </div>

          <p
            v-if="visibleUpdates.length === 0"
            class="mt-4 rounded-[4px] border border-white/10 bg-black/40 p-4 text-xs text-white/55"
          >
            No updates in this filter yet.
          </p>

          <div v-else class="mt-4 space-y-2.5">
            <article
              v-for="u in visibleUpdates"
              :key="u.id"
              class="rounded-[4px] border border-white/10 bg-black/40 p-3.5"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em]',
                    updateBadgeClass(u.updateType),
                  ]"
                >
                  {{ friendlyUpdateLabel(u.updateType) }}
                </span>
                <span class="text-[10px] text-white/45">{{ formatTimestamp(u.createdAt) }}</span>
              </div>
              <h4 class="mt-1.5 text-sm font-extrabold text-white">{{ u.title }}</h4>
              <p class="mt-1 whitespace-pre-line text-xs leading-relaxed text-white/70">
                {{ u.body }}
              </p>
              <p class="mt-2 text-[10px] font-bold text-white/45">
                {{ u.authorName }} · {{ formatRole(u.authorRole) }}
              </p>
            </article>
          </div>

          <button
            v-if="filteredUpdates.length > 5"
            type="button"
            class="mt-3 w-full rounded-[4px] border border-white/15 py-2 text-xs font-extrabold text-white/75 hover:border-brand hover:text-brand cursor-pointer"
            @click="showAllUpdates = !showAllUpdates"
          >
            {{
              showAllUpdates
                ? 'Show Fewer Updates'
                : `Show All ${filteredUpdates.length} Updates`
            }}
          </button>
        </section>
      </div>
    </div>
  </div>
</template>
