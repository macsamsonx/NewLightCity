<script setup lang="ts">
import {
  ADMIN_ROLE_LABELS,
  type AdminRole,
  type LifeClassBatch,
  type LifeClassOverviewPayload,
} from '../../../shared/types/admin'
import LifeClassNavIcon from './LifeClassNavIcon.vue'

const props = defineProps<{
  overview: LifeClassOverviewPayload | null
  activeBatchId: number | null
  currentWeek: number
  userName: string
  userRole: AdminRole
  canManageBatches: boolean
}>()

const emit = defineEmits<{
  'select-batch': [batchId: number]
  'open-student': [studentId: number]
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

const ATTENTION_LIMIT = 5
const showAllAttention = ref(false)
watch(
  () => props.activeBatchId,
  () => {
    showAllAttention.value = false
  },
)

// Students with the most things to follow up come first.
const attentionForBatch = computed(() =>
  (props.overview?.attentionItems || [])
    .filter((i) => !currentBatch.value || i.batchId === currentBatch.value.id)
    .sort((a, b) => b.reasons.length - a.reasons.length),
)
const shownAttention = computed(() =>
  showAllAttention.value
    ? attentionForBatch.value
    : attentionForBatch.value.slice(0, ATTENTION_LIMIT),
)

const classProgress = computed(() => {
  const b = currentBatch.value
  if (!b) return ''
  const today = lifeclassTodayIso()
  if (b.startDate > today) return `Starts ${formatLifeclassDate(b.startDate)}`
  if (b.graduationDate && b.graduationDate < today) {
    return `Finished ${formatLifeclassDate(b.graduationDate)}`
  }
  return `Week ${props.currentWeek} of 9`
})

const journey = computed(() => {
  const b = currentBatch.value
  if (!b) return []
  return [
    {
      title: 'Pre-Encounter',
      detail: 'Weeks 1–4',
      date: `Starts ${formatLifeclassDate(b.startDate)}`,
    },
    {
      title: 'Encounter Weekend',
      detail: 'Date of New Birth',
      date: formatLifeclassDate(b.encounterDate),
    },
    {
      title: 'Graduation & Baptism',
      detail: 'After Weeks 5–9',
      date: formatLifeclassDate(b.graduationDate),
    },
  ]
})

const summaryItems = computed(() => {
  const b = currentBatch.value
  if (!b) return []
  const total = b.studentCount ?? 0
  const rate = currentAttendanceRate.value
  return [
    { label: 'Students', value: String(total), of: '', detail: 'Enrolled', class: 'text-white' },
    {
      label: 'Attendance',
      value: rate === null ? '–' : `${rate}%`,
      of: '',
      detail: rate === null ? 'Not recorded yet' : 'Came to class',
      class: lifeclassAttendanceTextClass(rate),
    },
    {
      label: 'Encounter',
      value: String(b.encounterCount ?? 0),
      of: `of ${total}`,
      detail: 'Attended',
      class: (b.encounterCount ?? 0) > 0 ? 'text-emerald-300' : 'text-white',
    },
    {
      label: 'Baptism ready',
      value: String(b.baptismReadyCount ?? 0),
      of: `of ${total}`,
      detail: 'Day 62 checked',
      class: (b.baptismReadyCount ?? 0) > 0 ? 'text-emerald-300' : 'text-white',
    },
  ]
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

const quickActions = computed(() => [
  {
    id: 'attendance' as const,
    title: isPastor.value ? 'Review Attendance' : 'Take Attendance',
    desc: isPastor.value ? 'Who came each week' : 'Mark who came to class',
  },
  {
    id: 'activities' as const,
    title: isPastor.value ? 'Review Workbooks' : 'Check Workbooks',
    desc: `Week ${props.currentWeek} daily lessons`,
  },
  {
    id: 'students' as const,
    title: isPastor.value ? 'Student Progress' : 'Manage Students',
    desc: isPastor.value ? 'Grades and follow-up' : 'Add students, see grades',
  },
  props.canManageBatches
    ? { id: 'batches' as const, title: 'Classes & Batches', desc: 'Start or switch classes' }
    : { id: 'curriculum' as const, title: '63-Day Book Guide', desc: 'Browse the lessons' },
])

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
</script>

<template>
  <div class="space-y-6 lg:space-y-7">
    <!-- No classes yet: how to start -->
    <section
      v-if="!currentBatch"
      class="rounded-[6px] border border-white/10 bg-[#111111] p-5 sm:p-7"
    >
      <h2 class="text-xl font-extrabold tracking-tight text-white">Hello, {{ userName }}!</h2>
      <template v-if="canManageBatches">
        <p class="mt-1.5 text-sm text-white/75">Four steps to run your first LifeClass:</p>
        <ol class="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-white/75">
          <li><strong class="text-white">Create a class</strong> with its start date and time.</li>
          <li><strong class="text-white">Add students</strong> and their cell leaders.</li>
          <li><strong class="text-white">Take attendance</strong> each Sunday.</li>
          <li><strong class="text-white">Check workbooks</strong> every week.</li>
        </ol>
        <button
          type="button"
          class="mt-5 h-12 rounded-[4px] bg-brand px-5 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
          @click="emit('open-tab', 'batches')"
        >
          Create your first class
        </button>
      </template>
      <p v-else class="mt-1.5 text-sm text-white/75">
        No class has been created yet. A LifeClass Admin can create one.
      </p>
    </section>

    <template v-else>
      <section>
        <h2 class="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
          Hello, {{ userName }}!
        </h2>
        <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/65">
          <strong class="font-extrabold text-white">{{ classProgress }}</strong>
          <span>{{ currentBatch.meetingSchedule }}</span>
          <span
            v-if="currentBatch.status !== 'active'"
            :class="[
              'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
              batchStatusClass(currentBatch.status),
            ]"
          >
            {{ currentBatch.status }}
          </span>
        </p>

        <!-- Main tasks -->
        <div class="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <button
            v-for="(act, idx) in quickActions"
            :key="act.id"
            type="button"
            :class="[
              'min-h-28 flex-col justify-between gap-3 rounded-[6px] border p-3.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-4',
              idx === 0
                ? 'border-brand bg-brand text-ink hover:bg-brand-hover'
                : 'border-white/10 bg-[#111111] text-white hover:border-white/25',
              idx < 2 ? 'flex' : 'hidden lg:flex',
            ]"
            @click="handleQuickAction(act.id)"
          >
            <LifeClassNavIcon
              :name="act.id"
              :class="['h-6 w-6', idx === 0 ? '' : 'text-brand']"
            />
            <span>
              <span class="block text-[15px] font-extrabold leading-tight">{{ act.title }}</span>
              <span :class="['mt-1 block text-xs', idx === 0 ? '' : 'text-white/65']">
                {{ act.desc }}
              </span>
            </span>
          </button>
        </div>
      </section>

      <!-- Class totals -->
      <dl
        class="grid grid-cols-2 gap-x-4 gap-y-4 rounded-[6px] border border-white/10 bg-[#111111] p-4 sm:p-5 lg:grid-cols-4"
      >
        <div v-for="item in summaryItems" :key="item.label">
          <dt class="text-xs font-bold text-white/65">{{ item.label }}</dt>
          <dd class="mt-0.5">
            <span
              :class="[
                'text-2xl font-extrabold tracking-tight tabular-nums lg:text-3xl',
                item.class,
              ]"
            >
              {{ item.value }}
            </span>
            <span v-if="item.of" class="ml-1 text-sm font-bold text-white/55">{{ item.of }}</span>
            <span class="block text-xs text-white/55">{{ item.detail }}</span>
          </dd>
        </div>
      </dl>
    </template>

    <!-- 4. FULL-WIDTH JOURNEY & PASTORAL FOLLOW-UP (CLEAN BALANCED LAYOUT) -->
    <div
      v-if="currentBatch"
      :class="SHOW_UPDATES_PANEL ? 'grid gap-6 lg:grid-cols-[1.15fr_0.85fr]' : 'space-y-6'"
    >
      <!-- PRIMARY COLUMN: Visual 63-Day Journey + Students Needing Follow-Up -->
      <div class="space-y-6">
        <!-- Students needing follow-up -->
        <section>
          <h3 class="text-base font-extrabold text-white">
            Students needing attention
            <span v-if="attentionForBatch.length > 0" class="tabular-nums text-white/55">
              ({{ attentionForBatch.length }})
            </span>
          </h3>

          <p
            v-if="(currentBatch.studentCount ?? 0) === 0"
            class="mt-2.5 rounded-[6px] border border-white/10 bg-[#111111] p-4 text-sm text-white/65"
          >
            No students enrolled yet.
            <button
              type="button"
              class="font-extrabold text-brand underline cursor-pointer"
              @click="emit('open-tab', 'students')"
            >
              Go to Students
            </button>
          </p>

          <p
            v-else-if="attentionForBatch.length === 0"
            class="mt-2.5 rounded-[6px] border border-emerald-500/35 bg-emerald-500/10 p-4 text-sm font-bold text-emerald-300"
          >
            Everyone is on track: books given, good attendance and passing workbooks.
          </p>

          <div v-else class="mt-2.5 rounded-[6px] border border-white/10 bg-[#111111]">
            <ul class="divide-y divide-white/8">
              <li v-for="item in shownAttention" :key="item.studentId">
                <button
                  type="button"
                  class="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-white/8 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                  @click="emit('open-student', item.studentId)"
                >
                  <span class="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                    <span class="block text-sm font-extrabold text-white">
                      {{ item.studentName }}
                      <span v-if="item.cellLeaderName" class="block text-xs font-normal text-white/55">
                        {{ item.cellLeaderName }}
                      </span>
                    </span>
                    <span class="block text-xs font-bold text-amber-300 sm:text-right">
                      {{ item.reasons.join(', ') }}
                    </span>
                  </span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.4"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="h-4 w-4 shrink-0 text-white/45"
                    aria-hidden="true"
                  >
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </button>
              </li>
            </ul>
            <button
              v-if="attentionForBatch.length > ATTENTION_LIMIT"
              type="button"
              :aria-expanded="showAllAttention"
              class="h-12 w-full border-t border-white/10 text-sm font-extrabold text-brand cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
              @click="showAllAttention = !showAllAttention"
            >
              {{ showAllAttention ? 'Show fewer' : `Show all ${attentionForBatch.length}` }}
            </button>
          </div>
        </section>

        <!-- 63-day journey -->
        <section>
          <div class="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 class="text-base font-extrabold text-white">63-day journey</h3>
            <p class="text-xs text-white/60">
              Coordinator: {{ currentBatch.coordinatorName || 'Unassigned' }}
            </p>
          </div>
          <ol
            class="mt-2.5 divide-y divide-white/8 rounded-[6px] border border-white/10 bg-[#111111] sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0"
          >
            <li
              v-for="stage in journey"
              :key="stage.title"
              class="flex items-center justify-between gap-3 px-4 py-3 sm:block"
            >
              <div>
                <p class="text-sm font-extrabold text-white">{{ stage.title }}</p>
                <p class="text-xs text-white/60">{{ stage.detail }}</p>
              </div>
              <p class="text-right text-xs font-bold text-brand sm:mt-2 sm:text-left">
                {{ stage.date }}
              </p>
            </li>
          </ol>
        </section>

        <!-- Other classes (only when there is more than one) -->
        <section v-if="otherBatches.length > 0">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-extrabold text-white">Other classes</h3>
            <button
              type="button"
              class="h-11 text-sm font-extrabold text-brand hover:underline cursor-pointer"
              @click="emit('open-tab', 'batches')"
            >
              See all
            </button>
          </div>
          <ul class="divide-y divide-white/8 rounded-[6px] border border-white/10 bg-[#111111]">
            <li
              v-for="b in otherBatches"
              :key="b.id"
              class="flex items-center justify-between gap-3 px-4 py-2.5"
            >
              <div class="min-w-0">
                <p class="text-sm font-extrabold text-white">{{ b.name }}</p>
                <p class="text-xs text-white/60">
                  <span class="capitalize">{{ b.status }}</span> · {{ b.studentCount ?? 0 }} students
                  · {{ formatLifeclassDate(b.startDate) }}
                </p>
              </div>
              <button
                type="button"
                :aria-label="`Switch to ${b.name}`"
                class="h-11 shrink-0 rounded-[4px] border border-white/15 px-4 text-xs font-extrabold text-white/80 hover:text-white cursor-pointer"
                @click="emit('select-batch', b.id)"
              >
                Switch
              </button>
            </li>
          </ul>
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
