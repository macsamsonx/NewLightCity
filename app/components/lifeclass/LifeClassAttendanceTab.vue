<script setup lang="ts">
import type {
  LifeClassAttendanceRecord,
  LifeClassAttendanceStatus,
  LifeClassSession,
  LifeClassStudent,
  LifeClassStudentGender,
} from '../../../shared/types/admin'
import LifeClassAttendanceRow from './LifeClassAttendanceRow.vue'
import LifeClassGenderFilter from './LifeClassGenderFilter.vue'
import LifeClassSaveBar from './LifeClassSaveBar.vue'
import LifeClassStrip from './LifeClassStrip.vue'

const props = defineProps<{
  batchId: number | null
  batchName: string
  canTakeAttendance: boolean
}>()

const emit = defineEmits<{
  refreshOverview: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
  'update:dirty': [dirty: boolean]
}>()

const { openConfirm } = useConfirmDialog()

const sessions = ref<LifeClassSession[]>([])
const students = ref<LifeClassStudent[]>([])
const records = ref<LifeClassAttendanceRecord[]>([])
const selectedSessionId = ref<number | null>(null)
const loading = ref(false)
const saving = ref(false)
const saveError = ref('')
const justSaved = ref(false)
const genderFilter = ref<'all' | LifeClassStudentGender>('all')
const searchQuery = ref('')

const toolsEl = ref<HTMLElement | null>(null)
const rollEl = ref<HTMLElement | null>(null)

const draftStatus = reactive<Record<number, LifeClassAttendanceStatus>>({})
const draftRemarks = reactive<Record<number, string>>({})

const selectedSession = computed(
  () => sessions.value.find((s) => s.id === selectedSessionId.value) || null,
)

const savedByStudent = computed(() => {
  const map = new Map<number, LifeClassAttendanceRecord>()
  for (const r of records.value) {
    if (r.sessionId === selectedSessionId.value) map.set(r.studentId, r)
  }
  return map
})

// The gender filter decides who Mark All and Save apply to. Search only narrows what is shown.
const genderStudents = computed(() =>
  genderFilter.value === 'all'
    ? students.value
    : students.value.filter((s) => s.gender === genderFilter.value),
)

const shownStudents = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return genderStudents.value
  return genderStudents.value.filter(
    (s) => s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q),
  )
})

watch([searchQuery, genderFilter], () => showLifeclassListStart(rollEl.value, [toolsEl.value]), {
  flush: 'post',
})

function statusFor(studentId: number): LifeClassAttendanceStatus | null {
  return props.canTakeAttendance
    ? draftStatus[studentId] || 'present'
    : savedByStudent.value.get(studentId)?.status || null
}

const totals = computed(() => {
  const t = { present: 0, late: 0, absent: 0, excused: 0 }
  for (const s of genderStudents.value) {
    const status = statusFor(s.id)
    if (status) t[status] += 1
  }
  return t
})

const TOTAL_ITEMS = [
  { id: 'present', class: 'text-emerald-300' },
  { id: 'absent', class: 'text-red-300' },
  { id: 'late', class: 'text-amber-300' },
  { id: 'excused', class: 'text-sky-300' },
] as const

// Late and excused only exist on older records, so they are counted only when there are some.
const shownTotals = computed(() =>
  TOTAL_ITEMS.filter((t) => t.id === 'present' || t.id === 'absent' || totals.value[t.id] > 0),
)

function hasUnsavedEdit(studentId: number): boolean {
  const saved = savedByStudent.value.get(studentId)
  return (
    (draftStatus[studentId] || 'present') !== (saved?.status || 'present') ||
    (draftRemarks[studentId] || '').trim() !== (saved?.remarks || '')
  )
}

const dirty = computed(
  () => props.canTakeAttendance && students.value.some((s) => hasUnsavedEdit(s.id)),
)
const hasUnrecorded = computed(() =>
  genderStudents.value.some((s) => !savedByStudent.value.has(s.id)),
)
const canSave = computed(
  () => genderStudents.value.length > 0 && (dirty.value || hasUnrecorded.value),
)

watch(dirty, (value) => {
  emit('update:dirty', value)
  if (value) justSaved.value = false
})

function extractError(err: unknown, fallback: string): string {
  return (err as { data?: { statusMessage?: string } })?.data?.statusMessage || fallback
}

function hydrateDraft() {
  for (const s of students.value) {
    const saved = savedByStudent.value.get(s.id)
    draftStatus[s.id] = saved?.status || 'present'
    draftRemarks[s.id] = saved?.remarks || ''
  }
}

// --- Sessions ---------------------------------------------------------------

/** Latest session dated today or earlier, otherwise the first session. */
function defaultSessionId(list: LifeClassSession[]): number | null {
  const today = lifeclassTodayIso()
  let bestId: number | null = null
  let bestDate = ''
  for (const s of list) {
    if (s.sessionDate && s.sessionDate <= today && s.sessionDate >= bestDate) {
      bestId = s.id
      bestDate = s.sessionDate
    }
  }
  return bestId ?? list[0]?.id ?? null
}

function shortSessionLabel(sess: LifeClassSession): string {
  if (sess.sessionType === 'encounter') return 'Encounter'
  if (sess.sessionType === 'graduation') return 'Graduation'
  return `Week ${sess.weekNumber}`
}

const sessionItems = computed(() => {
  const today = lifeclassTodayIso()
  const total = students.value.length
  return sessions.value.map((sess) => {
    const recs = records.value.filter((r) => r.sessionId === sess.id)
    const attended = recs.filter((r) => r.status === 'present' || r.status === 'late').length
    const base = { id: sess.id, label: shortSessionLabel(sess) }
    if (recs.length === 0) {
      const isDue = Boolean(sess.sessionDate && sess.sessionDate <= today)
      return {
        ...base,
        detail: isDue ? 'Not recorded' : formatLifeclassDate(sess.sessionDate, 'short'),
        detailClass: 'text-white/65',
        heading: 'Not recorded yet',
      }
    }
    if (recs.length < total) {
      return {
        ...base,
        detail: `${recs.length}/${total} saved`,
        detailClass: 'text-amber-300',
        heading: `Partly saved: ${recs.length} of ${total} students`,
      }
    }
    return {
      ...base,
      detail: `${attended}/${total} here`,
      detailClass: 'text-emerald-300',
      heading: `${attended} of ${total} attended`,
    }
  })
})

const selectedItem = computed(
  () => sessionItems.value.find((s) => s.id === selectedSessionId.value) || null,
)

async function selectSession(id: number) {
  if (id === selectedSessionId.value || saving.value) return
  if (dirty.value) {
    const ok = await openConfirm({
      tone: 'warning',
      eyebrow: 'Unsaved Attendance',
      title: 'Switch session without saving?',
      itemLabel: selectedSession.value?.title,
      description: 'The attendance marks you changed for this session will be lost.',
      confirmLabel: 'Switch Without Saving',
      cancelLabel: 'Keep Editing',
    })
    if (!ok) return
  }
  selectedSessionId.value = id
  justSaved.value = false
  saveError.value = ''
  hydrateDraft()
}

// --- Loading & saving -------------------------------------------------------

function fetchAttendance(batchId: number) {
  return $fetch<{
    sessions: LifeClassSession[]
    students: LifeClassStudent[]
    records: LifeClassAttendanceRecord[]
  }>('/api/lifeclass/attendance', { query: { batchId } })
}

async function loadAttendance() {
  const batchId = props.batchId
  sessions.value = []
  students.value = []
  records.value = []
  selectedSessionId.value = null
  justSaved.value = false
  saveError.value = ''
  if (!batchId) return
  loading.value = true
  try {
    const res = await fetchAttendance(batchId)
    if (props.batchId !== batchId) return
    sessions.value = res.sessions
    students.value = res.students
    records.value = res.records
    selectedSessionId.value = defaultSessionId(res.sessions)
    hydrateDraft()
  } catch (err) {
    if (props.batchId !== batchId) return
    emit('notice', { type: 'error', text: extractError(err, 'Unable to load attendance data.') })
  } finally {
    if (props.batchId === batchId) loading.value = false
  }
}

watch(
  () => props.batchId,
  () => {
    genderFilter.value = 'all'
    searchQuery.value = ''
    loadAttendance()
  },
  { immediate: true },
)

function markAllPresent() {
  for (const s of genderStudents.value) {
    draftStatus[s.id] = 'present'
  }
}

async function saveAttendance() {
  const batchId = props.batchId
  const sessionId = selectedSessionId.value
  if (!batchId || !sessionId || !canSave.value || saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    // Unrecorded students default to "present", so students hidden by the gender filter
    // are only saved if someone actually edited them.
    const scopeIds = new Set(genderStudents.value.map((s) => s.id))
    const entries = students.value
      .filter((s) => scopeIds.has(s.id) || hasUnsavedEdit(s.id))
      .map((s) => ({
        studentId: s.id,
        status: draftStatus[s.id] || 'present',
        remarks: (draftRemarks[s.id] || '').trim(),
      }))
    await $fetch('/api/lifeclass/attendance', {
      method: 'PUT',
      body: { batchId, sessionId, entries },
    })
  } catch (err) {
    saveError.value = extractError(err, 'Not saved. Check your connection and try again.')
    saving.value = false
    return
  }

  emit('refreshOverview')
  // Refresh in place, without the loading state, so the list keeps its scroll position.
  try {
    const res = await fetchAttendance(batchId)
    if (props.batchId !== batchId) return
    sessions.value = res.sessions
    students.value = res.students
    records.value = res.records
    hydrateDraft()
    justSaved.value = true
  } catch {
    saveError.value = 'Saved, but the page could not refresh. Reload to see the latest.'
  } finally {
    saving.value = false
  }
}

// --- Keyboard & leaving -----------------------------------------------------

function moveFocus(studentId: number, direction: 'up' | 'down') {
  const list = rollEl.value
  if (!list) return
  const columns = getComputedStyle(list).gridTemplateColumns.split(' ').length
  const index = shownStudents.value.findIndex((s) => s.id === studentId)
  const buttons = list.querySelectorAll<HTMLButtonElement>('[data-roll-main]')
  const next = buttons[index + (direction === 'down' ? columns : -columns)]
  // Jump, not the site's smooth scroll, which lags behind fast key presses.
  next?.focus({ preventScroll: true })
  next?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
}

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value) event.preventDefault()
}

onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload))

defineExpose({ loadAttendance })
</script>

<template>
  <div>
    <div
      v-if="!batchId"
      class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
    >
      Select or create a LifeClass batch first to manage weekly &amp; Encounter attendance.
    </div>

    <p v-else-if="loading" class="text-sm text-white/60">Loading attendance...</p>

    <template v-else-if="selectedSession">
      <LifeClassStrip
        :items="sessionItems"
        :selected-id="selectedSessionId"
        label="Choose a session"
        :disabled="saving"
        @select="selectSession"
      />

      <!-- Session heading -->
      <div class="mt-3">
        <h2 class="text-balance text-xl font-extrabold tracking-tight text-white">
          {{ selectedSession.title }}
        </h2>
        <p class="mt-1 text-xs text-white/60">
          {{ formatLifeclassDate(selectedSession.sessionDate, 'long') }} · {{ selectedItem?.heading }}
        </p>
        <p
          v-if="canTakeAttendance && selectedSession.sessionType === 'encounter'"
          class="mt-2 text-xs font-semibold text-brand"
        >
          Students saved as Present here also get their Encounter Attended milestone.
        </p>
      </div>

      <p
        v-if="students.length === 0"
        class="mt-5 rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/60"
      >
        Enroll students in this batch first to take attendance.
      </p>

      <template v-else>
        <!-- Find & filter -->
        <div
          ref="toolsEl"
          class="-mx-1 mt-2 flex flex-wrap items-center gap-3 px-1 py-2 [--lc-pin-top:calc(var(--lc-head-h)+var(--lc-strip-h))] sm:[@media(min-height:760px)]:lc-pin"
        >
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search name or code..."
            aria-label="Search students by name or code"
            class="h-11 w-full rounded-[4px] border border-white/15 bg-[#111111] px-3 text-sm text-white focus:border-brand focus:outline-none sm:w-64"
          />
          <LifeClassGenderFilter v-model="genderFilter" :students="students" />
          <button
            v-if="canTakeAttendance && genderStudents.length > 0 && !searchQuery.trim()"
            type="button"
            :disabled="saving"
            class="h-11 rounded-[4px] border border-white/15 px-3 text-xs font-extrabold text-white/75 hover:text-white cursor-pointer sm:ml-auto"
            @click="markAllPresent"
          >
            Mark all{{ genderFilter === 'all' ? '' : ` ${genderFilter}` }} present
          </button>
        </div>

        <p v-if="canTakeAttendance" class="mt-2 text-xs text-white/60">
          Everyone starts as Present. Tap a name to mark it absent.
          <template v-if="genderFilter !== 'all'">
            Save records the {{ genderFilter }} students, plus any changes you made to others.
          </template>
          <span class="hidden lg:inline">
            Keyboard: ↑ ↓ to move, then P or A.
          </span>
        </p>

        <!-- Roll call -->
        <ul
          v-if="shownStudents.length > 0"
          ref="rollEl"
          class="lc-list mt-3 grid grid-cols-1 items-start gap-1.5 xl:grid-cols-2 xl:gap-x-3"
        >
          <LifeClassAttendanceRow
            v-for="st in shownStudents"
            :key="`${selectedSessionId}-${st.id}`"
            :student="st"
            :status="statusFor(st.id)"
            :remarks="
              canTakeAttendance
                ? draftRemarks[st.id] || ''
                : savedByStudent.get(st.id)?.remarks || ''
            "
            :read-only="!canTakeAttendance"
            :disabled="saving"
            @update:status="draftStatus[st.id] = $event"
            @update:remarks="draftRemarks[st.id] = $event"
            @move="moveFocus(st.id, $event)"
          />
        </ul>
        <p
          v-else
          class="mt-3 rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/60"
        >
          <template v-if="searchQuery.trim()">
            No student matches “{{ searchQuery.trim() }}”.
            <button
              type="button"
              class="font-extrabold text-brand underline cursor-pointer"
              @click="searchQuery = ''"
            >
              Clear search
            </button>
          </template>
          <template v-else>
            No {{ genderFilter }} students in this batch. Set a student's gender in the Students tab.
          </template>
        </p>

        <LifeClassSaveBar
          :read-only="!canTakeAttendance"
          :saving="saving"
          :can-save="canSave"
          :dirty="dirty"
          :just-saved="justSaved"
          :has-unrecorded="hasUnrecorded"
          :error="saveError"
          save-noun="attendance"
          @save="saveAttendance"
        >
          <span v-if="genderFilter !== 'all'" class="font-extrabold capitalize text-white">
            {{ genderFilter }}
          </span>
          <span v-for="t in shownTotals" :key="t.id" class="whitespace-nowrap">
            <strong :class="['text-sm font-extrabold tabular-nums', t.class]">{{
              totals[t.id]
            }}</strong>
            {{ t.id }}
          </span>
        </LifeClassSaveBar>
      </template>
    </template>

    <p
      v-else
      class="rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/60"
    >
      No sessions found for this class.
    </p>
  </div>
</template>
