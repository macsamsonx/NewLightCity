<script setup lang="ts">
import type {
  LifeClassActivityRecordStatus,
  LifeClassAttendanceStatus,
  LifeClassAttentionItem,
  LifeClassStudent,
  LifeClassStudentActivityEntry,
  LifeClassStudentGender,
  LifeClassStudentProgressPayload,
  LifeClassStudentStanding,
  LifeClassStudentStatus,
  LifeClassWorkbookPart,
} from '../../../shared/types/admin'
import AdminModal from '../admin/AdminModal.vue'
import AdminActionMenu, { type AdminActionMenuItem } from '../admin/AdminActionMenu.vue'
import LifeClassGenderFilter from './LifeClassGenderFilter.vue'
import LifeClassStudentCard from './LifeClassStudentCard.vue'

const props = defineProps<{
  batchId: number | null
  batchName: string
  attentionItems: LifeClassAttentionItem[]
  /** Open this student's report straight away (used by links on Home). */
  openStudentId?: number | null
  canEditStudents: boolean
  canDeleteRecords: boolean
}>()

const emit = defineEmits<{
  refreshOverview: []
  openedStudent: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
}>()

const { openConfirm } = useConfirmDialog()

const studentMenuItems = computed<AdminActionMenuItem[]>(() => {
  const items: AdminActionMenuItem[] = []
  if (props.canEditStudents) {
    items.push({ id: 'edit', label: 'Edit Student', icon: 'edit' })
  }
  if (props.canDeleteRecords) {
    items.push({
      id: 'delete',
      label: 'Delete Student',
      icon: 'delete',
      tone: 'danger',
      dividerBefore: items.length > 0,
    })
  }
  return items
})

function handleStudentAction(actionId: string, s: LifeClassStudent) {
  if (actionId === 'edit') {
    editingStudent.value = { ...s }
  } else if (actionId === 'delete') {
    deleteStudent(s)
  }
}

const students = ref<LifeClassStudent[]>([])
const batchSummary = ref<{
  avgAttendance: number | null
  avgGrade: number | null
}>({
  avgAttendance: null,
  avgGrade: null,
})

const loading = ref(false)
const loadError = ref('')
const searchQuery = ref('')
const genderFilter = ref<'all' | LifeClassStudentGender>('all')
const followUpOnly = ref(false)

const reasonsByStudent = computed(
  () => new Map(props.attentionItems.map((item) => [item.studentId, item.reasons])),
)
const followUpCount = computed(
  () => students.value.filter((s) => reasonsByStudent.value.has(s.id)).length,
)
const isFiltered = computed(
  () => Boolean(searchQuery.value.trim()) || genderFilter.value !== 'all' || followUpOnly.value,
)
const shownStudents = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return students.value.filter(
    (s) =>
      (genderFilter.value === 'all' || s.gender === genderFilter.value) &&
      (!followUpOnly.value || reasonsByStudent.value.has(s.id)) &&
      (!q ||
        [s.fullName, s.studentCode, s.cellLeaderName, s.phone].some((text) =>
          text?.toLowerCase().includes(q),
        )),
  )
})

const toolsEl = ref<HTMLElement | null>(null)
const searchEl = ref<HTMLElement | null>(null)
const listEl = ref<HTMLElement | null>(null)
watch(
  [searchQuery, genderFilter, followUpOnly],
  () => showLifeclassListStart(listEl.value, [toolsEl.value, searchEl.value]),
  { flush: 'post' },
)

function clearFilters() {
  searchQuery.value = ''
  genderFilter.value = 'all'
  followUpOnly.value = false
}

const showAddModal = ref(false)
const saving = ref(false)
const editingStudent = ref<LifeClassStudent | null>(null)

// Student Progress Detail Modal
const progressData = ref<LifeClassStudentProgressPayload | null>(null)
const progressLoading = ref(false)
const activeProgressStudentId = ref<number | null>(null)

const newStudent = reactive({
  fullName: '',
  gender: '' as '' | LifeClassStudentGender,
  email: '',
  phone: '',
  cellLeaderName: '',
  invitedBy: '',
  bookReceived: true,
  status: 'active' as LifeClassStudentStatus,
  notes: '',
})

function extractError(err: unknown, fallback: string): string {
  return (err as { data?: { statusMessage?: string } })?.data?.statusMessage || fallback
}

async function fetchStudents() {
  const batchId = props.batchId
  loadError.value = ''
  if (!batchId) {
    students.value = []
    return
  }
  loading.value = true
  try {
    const res = await $fetch<{
      students: LifeClassStudent[]
      summary?: { avgAttendance: number | null; avgGrade: number | null }
    }>('/api/lifeclass/students', { query: { batchId } })
    if (props.batchId !== batchId) return
    students.value = res.students
    if (res.summary) batchSummary.value = res.summary
  } catch (err) {
    if (props.batchId !== batchId) return
    const text = extractError(err, 'Unable to load students. Check your connection.')
    if (students.value.length > 0) emit('notice', { type: 'error', text })
    else loadError.value = text
  } finally {
    if (props.batchId === batchId) loading.value = false
  }
}

watch(
  () => props.batchId,
  () => {
    editingStudent.value = null
    progressData.value = null
    activeProgressStudentId.value = null
    students.value = []
    batchSummary.value = { avgAttendance: null, avgGrade: null }
    clearFilters()
    fetchStudents()
  },
  { immediate: true },
)

watch(
  () => props.openStudentId,
  (studentId) => {
    if (!studentId) return
    openStudentProgress(studentId)
    emit('openedStudent')
  },
  { immediate: true },
)

async function openStudentProgress(studentId: number) {
  activeProgressStudentId.value = studentId
  progressLoading.value = true
  progressData.value = null
  try {
    progressData.value = await $fetch<LifeClassStudentProgressPayload>(
      `/api/lifeclass/students/${studentId}/progress`,
    )
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Unable to load student progress.') })
    activeProgressStudentId.value = null
  } finally {
    progressLoading.value = false
  }
}

function closeProgress() {
  activeProgressStudentId.value = null
  progressData.value = null
}

function openEditFromProgress() {
  if (!progressData.value) return
  const target = { ...progressData.value.student }
  closeProgress()
  editingStudent.value = target
}

async function addStudent() {
  if (!props.batchId) return
  if (!newStudent.gender) {
    emit('notice', { type: 'error', text: 'Please select a gender (Male or Female).' })
    return
  }
  saving.value = true
  try {
    await $fetch('/api/lifeclass/students', {
      method: 'POST',
      body: {
        batchId: props.batchId,
        ...newStudent,
      },
    })
    newStudent.fullName = ''
    newStudent.gender = ''
    newStudent.email = ''
    newStudent.phone = ''
    newStudent.cellLeaderName = ''
    newStudent.invitedBy = ''
    newStudent.bookReceived = true
    newStudent.notes = ''
    showAddModal.value = false
    await fetchStudents()
    emit('refreshOverview')
    emit('notice', { type: 'success', text: 'Student enrolled in batch.' })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to enroll student.') })
  } finally {
    saving.value = false
  }
}

async function saveStudentEdit() {
  if (!editingStudent.value) return
  saving.value = true
  const editedId = editingStudent.value.id
  try {
    await $fetch(`/api/lifeclass/students/${editedId}`, {
      method: 'PATCH',
      body: {
        fullName: editingStudent.value.fullName,
        ...(editingStudent.value.gender ? { gender: editingStudent.value.gender } : {}),
        email: editingStudent.value.email || '',
        phone: editingStudent.value.phone || '',
        cellLeaderName: editingStudent.value.cellLeaderName || '',
        invitedBy: editingStudent.value.invitedBy || '',
        bookReceived: editingStudent.value.bookReceived,
        encounterAttended: editingStudent.value.encounterAttended,
        dateOfNewBirth: editingStudent.value.dateOfNewBirth || '',
        baptismReady: editingStudent.value.baptismReady,
        baptized: editingStudent.value.baptized,
        baptismDate: editingStudent.value.baptismDate || '',
        status: editingStudent.value.status,
        notes: editingStudent.value.notes || '',
      },
    })
    editingStudent.value = null
    await fetchStudents()
    emit('refreshOverview')
    emit('notice', { type: 'success', text: 'Student record and milestones updated.' })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to update student.') })
  } finally {
    saving.value = false
  }
}

async function deleteStudent(s: LifeClassStudent) {
  const ok = await openConfirm({
    tone: 'danger',
    eyebrow: 'Remove Student Record',
    title: `Remove "${s.fullName}"?`,
    itemLabel: s.fullName,
    itemMeta: `${s.studentCode}${s.cellLeaderName ? ` · Cell Leader: ${s.cellLeaderName}` : ''}`,
    description:
      'This permanently removes this student along with their attendance history and checked workbook activity records from the batch.',
    confirmLabel: 'Yes, Remove Student',
  })
  if (!ok) return
  try {
    await $fetch(`/api/lifeclass/students/${s.id}`, { method: 'DELETE' })
    if (activeProgressStudentId.value === s.id) closeProgress()
    await fetchStudents()
    emit('refreshOverview')
    emit('notice', { type: 'success', text: `Removed student "${s.fullName}".` })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to delete student.') })
  }
}

function standingBadgeClass(standing: LifeClassStudentStanding): string {
  if (standing === 'excellent') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (standing === 'passing') return 'border-brand/50 bg-brand/15 text-brand'
  if (standing === 'at_risk') return 'border-red-500/45 bg-red-500/15 text-red-300'
  return 'border-white/15 bg-white/5 text-white/55'
}

function standingLabel(standing: LifeClassStudentStanding): string {
  if (standing === 'excellent') return 'Excellent'
  if (standing === 'passing') return 'Passing'
  if (standing === 'at_risk') return 'Needs Follow-up'
  return 'Ungraded'
}

function attendancePillClass(status: LifeClassAttendanceStatus | null): string {
  if (status === 'present') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (status === 'late') return 'border-amber-400/45 bg-amber-500/15 text-amber-300'
  if (status === 'absent') return 'border-red-400/45 bg-red-500/15 text-red-300'
  if (status === 'excused') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  return 'border-white/15 bg-white/5 text-white/55'
}

type BookDayEntry = { dayNumber: number } & Partial<
  Record<LifeClassWorkbookPart, LifeClassStudentActivityEntry>
>

function bookPartOf(act: LifeClassStudentActivityEntry): LifeClassWorkbookPart {
  if (act.activityType === 'book_bible_reading') return 'bible'
  return act.activityType === 'book_prayer' ? 'prayer' : 'devotion'
}

function isRecorded(act: LifeClassStudentActivityEntry | undefined): boolean {
  return Boolean(act && (act.status !== 'pending' || act.score !== null))
}

// The report shows each book day once, with its three parts side by side.
const reportBook = computed(() => {
  const days = new Map<number, BookDayEntry>()
  const extras: LifeClassStudentActivityEntry[] = []
  for (const act of progressData.value?.activities || []) {
    const day = act.dayNumber === null ? null : days.get(act.dayNumber) || { dayNumber: act.dayNumber }
    if (!day || day[bookPartOf(act)]) {
      extras.push(act)
      continue
    }
    day[bookPartOf(act)] = act
    days.set(day.dayNumber, day)
  }
  const totals = LIFECLASS_WORKBOOK_PARTS.map(({ id, label }) => {
    const recorded = [...days.values()].map((day) => day[id]).filter(isRecorded)
    return {
      id,
      label,
      done: recorded.filter((act) => act?.status === 'checked').length,
      total: recorded.length,
    }
  })
  return { days: [...days.values()], extras, totals }
})

function bookPartChip(label: string, act: LifeClassStudentActivityEntry | undefined) {
  if (!act || !isRecorded(act)) {
    return { text: `${label} –`, spoken: `${label}: not recorded`, class: activityStatusClass('pending') }
  }
  const score = `${act.score ?? '–'}/${act.maxScore}`
  if (act.status === 'pending') {
    return {
      text: `${label} ✗`,
      spoken: `${label}: not done`,
      class: 'border-red-400/45 bg-red-500/15 text-red-300',
    }
  }
  const isFull = act.status === 'checked' && (act.score === null || act.score >= act.maxScore)
  const status = act.status === 'checked' ? 'done' : act.status.replace('_', ' ')
  return {
    text: isFull
      ? `${label} ✓`
      : act.status === 'checked'
        ? `${label} ${score}`
        : `${label} ${score}, ${status}`,
    spoken: `${label}: ${status}${isFull ? '' : `, ${score}`}`,
    class: activityStatusClass(act.status),
  }
}

function activityStatusClass(status: LifeClassActivityRecordStatus): string {
  if (status === 'checked') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (status === 'submitted') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  if (status === 'needs_revision') return 'border-amber-400/45 bg-amber-500/15 text-amber-300'
  return 'border-white/15 bg-white/5 text-white/55'
}

function milestonesDone(s: LifeClassStudent): string {
  return [
    s.bookReceived && 'Book',
    s.encounterAttended && 'Encounter',
    s.baptized ? 'Baptized' : s.baptismReady && 'Baptism ready',
  ]
    .filter(Boolean)
    .join(' · ')
}

defineExpose({ fetchStudents })
</script>

<template>
  <div>
    <div
      v-if="!batchId"
      class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
    >
      Select or create a LifeClass batch first to manage students.
    </div>

    <template v-else>
      <p v-if="loadError" role="alert" class="rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/75">
        {{ loadError }}
        <button
          type="button"
          class="font-extrabold text-brand underline cursor-pointer"
          @click="fetchStudents"
        >
          Try again
        </button>
      </p>
      <p v-else-if="loading && students.length === 0" class="text-sm text-white/60">
        Loading students...
      </p>

      <div
        v-else-if="students.length === 0"
        class="rounded-[6px] border border-white/10 bg-[#111111] p-6"
      >
        <p class="text-sm text-white/75">No students in {{ batchName }} yet.</p>
        <button
          v-if="canEditStudents"
          type="button"
          class="mt-4 h-11 rounded-[4px] bg-brand px-5 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
          @click="showAddModal = true"
        >
          Enroll the first student
        </button>
      </div>

      <template v-else>
        <!-- Find, filter & enroll. Phones pin the search box only; wider screens pin the whole row. -->
        <div
          ref="toolsEl"
          class="max-sm:contents sm:lc-pin sm:-mx-1 sm:-mt-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:px-1 sm:py-2"
        >
          <div ref="searchEl" class="max-sm:lc-pin max-sm:-mx-1 max-sm:-mt-2 max-sm:px-1 max-sm:py-2 sm:contents">
            <input
              v-model="searchQuery"
              type="search"
              placeholder="Search name, code, leader, phone..."
              aria-label="Search students by name, code, cell leader or phone"
              class="h-11 w-full rounded-[4px] border border-white/15 bg-[#111111] px-3 text-sm text-white focus:border-brand focus:outline-none sm:w-72"
            />
          </div>
          <div class="max-sm:mt-1 max-sm:flex max-sm:flex-wrap max-sm:gap-3 sm:contents">
            <LifeClassGenderFilter v-model="genderFilter" :students="students" />
            <button
              v-if="followUpCount > 0 || followUpOnly"
              type="button"
              :aria-pressed="followUpOnly"
              :class="[
                'h-11 rounded-[4px] border px-3 text-xs font-extrabold tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:outline-brand',
                followUpOnly
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                  : 'border-white/15 bg-[#111111] text-white/65 hover:text-white',
              ]"
              @click="followUpOnly = !followUpOnly"
            >
              Needs follow-up ({{ followUpCount }})
            </button>
            <button
              v-if="canEditStudents"
              type="button"
              class="h-11 rounded-[4px] bg-brand px-5 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer sm:ml-auto"
              @click="showAddModal = true"
            >
              + Enroll
            </button>
          </div>
        </div>

        <p class="mt-3 text-xs text-white/60 sm:mt-2" role="status">
          <template v-if="isFiltered">
            Showing {{ shownStudents.length }} of {{ students.length }} students
          </template>
          <template v-else>{{ students.length }} students</template>
          <template v-if="batchSummary.avgAttendance !== null">
            · Average attendance {{ batchSummary.avgAttendance }}%
          </template>
          <template v-if="batchSummary.avgGrade !== null">
            · Average grade {{ batchSummary.avgGrade }}%
          </template>
        </p>

        <p
          v-if="shownStudents.length === 0"
          class="mt-3 rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/60"
        >
          No student matches.
          <button
            type="button"
            class="font-extrabold text-brand underline cursor-pointer"
            @click="clearFilters"
          >
            Show all students
          </button>
        </p>

        <div v-else ref="listEl" class="lc-list">
          <!-- Phones, tablets & small laptops: cards -->
          <ul class="mt-3 grid items-start gap-1.5 md:grid-cols-2 md:gap-x-3 xl:hidden">
            <LifeClassStudentCard
              v-for="s in shownStudents"
              :key="s.id"
              :student="s"
              :reasons="reasonsByStudent.get(s.id) || []"
              :menu-items="studentMenuItems"
              @open="openStudentProgress(s.id)"
              @action="handleStudentAction($event, s)"
            />
          </ul>

          <!-- Wide screens: table -->
          <div class="mt-3 hidden rounded-[6px] border border-white/10 bg-[#111111] xl:block">
            <table class="w-full border-collapse text-left text-sm">
              <thead>
                <tr class="border-b border-white/10 text-xs font-bold text-white/65">
                  <th scope="col" class="px-4 py-3">Student</th>
                  <th scope="col" class="px-3 py-3">Cell leader</th>
                  <th scope="col" class="px-3 py-3">Attendance</th>
                  <th scope="col" class="px-3 py-3">Grade</th>
                  <th scope="col" class="px-3 py-3">Milestones</th>
                  <th scope="col" class="px-3 py-3"><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/8">
                <tr v-for="s in shownStudents" :key="s.id" class="align-top">
                  <th scope="row" class="px-4 py-3 font-normal">
                    <button
                      type="button"
                      class="text-left font-extrabold text-white hover:text-brand hover:underline cursor-pointer"
                      @click="openStudentProgress(s.id)"
                    >
                      {{ s.fullName }}
                    </button>
                    <span class="mt-0.5 block text-xs text-white/55">
                      <span v-if="s.gender" class="capitalize">{{ s.gender }} · </span>
                      <span v-if="s.status !== 'active'" class="capitalize">{{ s.status }} · </span>
                      {{ s.studentCode }}
                      <span v-if="s.phone"> · {{ s.phone }}</span>
                    </span>
                    <span
                      v-if="reasonsByStudent.has(s.id)"
                      class="mt-0.5 block text-xs font-bold text-amber-300"
                    >
                      Follow up: {{ reasonsByStudent.get(s.id)?.join(', ') }}
                    </span>
                  </th>
                  <td class="px-3 py-3 text-white/75">
                    {{ s.cellLeaderName || '–' }}
                    <span v-if="s.invitedBy" class="block text-xs text-white/55">
                      Invited by {{ s.invitedBy }}
                    </span>
                  </td>
                  <td class="px-3 py-3">
                    <template v-if="s.metrics && s.metrics.attendancePercent !== null">
                      <span
                        :class="[
                          'font-extrabold tabular-nums',
                          lifeclassAttendanceTextClass(s.metrics.attendancePercent),
                        ]"
                      >
                        {{ s.metrics.attendancePercent }}%
                      </span>
                      <span class="block text-xs text-white/55">
                        {{ s.metrics.sessionsAttended }} of {{ s.metrics.sessionsHeld }} held
                        <template v-if="s.metrics.lateCount">
                          · {{ s.metrics.lateCount }} late
                        </template>
                        <template v-if="s.metrics.absentCount">
                          · {{ s.metrics.absentCount }} absent
                        </template>
                      </span>
                    </template>
                    <span v-else class="text-xs text-white/55">Not recorded</span>
                  </td>
                  <td class="px-3 py-3">
                    <template v-if="s.metrics && s.metrics.gradePercent !== null">
                      <span
                        :class="[
                          'font-extrabold tabular-nums',
                          lifeclassGradeTextClass(s.metrics.standing),
                        ]"
                      >
                        {{ s.metrics.gradePercent }}%
                      </span>
                      <span class="block text-xs text-white/55">
                        {{ s.metrics.activitiesChecked }} of {{ s.metrics.totalActivities }} checked
                      </span>
                    </template>
                    <span v-else class="text-xs text-white/55">No grade yet</span>
                  </td>
                  <td class="px-3 py-3 text-xs leading-relaxed text-white/65">
                    {{ milestonesDone(s) || 'None yet' }}
                  </td>
                  <td class="px-3 py-2.5">
                    <div class="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        :aria-label="`Open report for ${s.fullName}`"
                        class="h-9 rounded-[4px] border border-white/15 px-3 text-xs font-extrabold text-white/75 hover:text-brand cursor-pointer"
                        @click="openStudentProgress(s.id)"
                      >
                        Report
                      </button>
                      <AdminActionMenu
                        :items="studentMenuItems"
                        :label="`More actions for ${s.fullName}`"
                        size="md"
                        @select="handleStudentAction($event, s)"
                      />
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>

      <!-- ENROLL STUDENT MODAL -->
      <AdminModal
        :open="showAddModal && canEditStudents"
        eyebrow="New Enrollment"
        title="Enroll a Student"
        :subtitle="`Adding to ${batchName}`"
        size="lg"
        @close="showAddModal = false"
      >
        <form id="enroll-student-form" class="space-y-4" @submit.prevent="addStudent">
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block">
              <span :class="lifeclassLabelClass">Full name (required)</span>
              <input v-model="newStudent.fullName" type="text" required :class="lifeclassFieldClass" />
            </label>
            <label class="block">
              <span :class="lifeclassLabelClass">Gender (required)</span>
              <select v-model="newStudent.gender" required :class="lifeclassFieldClass">
                <option value="" disabled>Choose...</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>
            <label class="block">
              <span :class="lifeclassLabelClass">Phone</span>
              <input v-model="newStudent.phone" type="tel" :class="lifeclassFieldClass" />
            </label>
            <label class="block">
              <span :class="lifeclassLabelClass">Email</span>
              <input v-model="newStudent.email" type="email" :class="lifeclassFieldClass" />
            </label>
            <label class="block">
              <span :class="lifeclassLabelClass">Cell leader</span>
              <input v-model="newStudent.cellLeaderName" type="text" :class="lifeclassFieldClass" />
            </label>
            <label class="block">
              <span :class="lifeclassLabelClass">Invited by</span>
              <input v-model="newStudent.invitedBy" type="text" :class="lifeclassFieldClass" />
            </label>
            <label class="block">
              <span :class="lifeclassLabelClass">Status</span>
              <select v-model="newStudent.status" :class="lifeclassFieldClass">
                <option value="active">Active</option>
                <option value="enrolled">Enrolled</option>
                <option value="graduated">Graduated</option>
                <option value="dropped">Dropped</option>
              </select>
            </label>
            <label class="block">
              <span :class="lifeclassLabelClass">Notes</span>
              <input v-model="newStudent.notes" type="text" :class="lifeclassFieldClass" />
            </label>
          </div>
          <label :class="lifeclassCheckRowClass">
            <input v-model="newStudent.bookReceived" type="checkbox" class="h-5 w-5 accent-brand" />
            63-Day Student Book given
          </label>
        </form>

        <template #footer>
          <button
            type="button"
            class="rounded-[4px] border border-white/15 px-4 py-2.5 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
            @click="showAddModal = false"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="enroll-student-form"
            :disabled="saving"
            class="rounded-[4px] bg-brand px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
          >
            {{ saving ? 'Saving...' : 'Save Student' }}
          </button>
        </template>
      </AdminModal>

      <!-- EDIT STUDENT & MILESTONES MODAL -->
      <AdminModal
        :open="Boolean(editingStudent && canEditStudents)"
        :eyebrow="editingStudent?.studentCode || 'Edit Student'"
        :title="editingStudent ? `Edit ${editingStudent.fullName}` : 'Edit Student'"
        size="lg"
        @close="editingStudent = null"
      >
        <form
          v-if="editingStudent"
          id="edit-student-form"
          class="space-y-7"
          @submit.prevent="saveStudentEdit"
        >
          <fieldset>
            <legend class="mb-3 text-sm font-extrabold text-white">Details</legend>
            <div class="grid gap-4 sm:grid-cols-2">
              <label class="block">
                <span :class="lifeclassLabelClass">Full name (required)</span>
                <input v-model="editingStudent.fullName" type="text" required :class="lifeclassFieldClass" />
              </label>
              <label class="block">
                <span :class="lifeclassLabelClass">Gender (required)</span>
                <select v-model="editingStudent.gender" required :class="lifeclassFieldClass">
                  <option :value="null" disabled>Choose...</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </label>
              <label class="block">
                <span :class="lifeclassLabelClass">Phone</span>
                <input v-model="editingStudent.phone" type="tel" :class="lifeclassFieldClass" />
              </label>
              <label class="block">
                <span :class="lifeclassLabelClass">Email</span>
                <input v-model="editingStudent.email" type="email" :class="lifeclassFieldClass" />
              </label>
              <label class="block">
                <span :class="lifeclassLabelClass">Cell leader</span>
                <input v-model="editingStudent.cellLeaderName" type="text" :class="lifeclassFieldClass" />
              </label>
              <label class="block">
                <span :class="lifeclassLabelClass">Invited by</span>
                <input v-model="editingStudent.invitedBy" type="text" :class="lifeclassFieldClass" />
              </label>
              <label class="block">
                <span :class="lifeclassLabelClass">Status</span>
                <select v-model="editingStudent.status" :class="lifeclassFieldClass">
                  <option value="active">Active</option>
                  <option value="enrolled">Enrolled</option>
                  <option value="graduated">Graduated</option>
                  <option value="dropped">Dropped</option>
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend class="mb-1.5 text-sm font-extrabold text-white">Milestones</legend>
            <div class="grid gap-x-4 sm:grid-cols-2">
              <label :class="lifeclassCheckRowClass">
                <input v-model="editingStudent.bookReceived" type="checkbox" class="h-5 w-5 accent-brand" />
                63-Day Book received
              </label>
              <label :class="lifeclassCheckRowClass">
                <input v-model="editingStudent.encounterAttended" type="checkbox" class="h-5 w-5 accent-brand" />
                Encounter Weekend attended
              </label>
              <label :class="lifeclassCheckRowClass">
                <input v-model="editingStudent.baptismReady" type="checkbox" class="h-5 w-5 accent-brand" />
                Ready for baptism (Day 62)
              </label>
              <label :class="lifeclassCheckRowClass">
                <input v-model="editingStudent.baptized" type="checkbox" class="h-5 w-5 accent-brand" />
                Water baptized
              </label>
            </div>
            <div class="mt-3 grid gap-4 sm:grid-cols-2">
              <label class="block">
                <span :class="lifeclassLabelClass">Date of New Birth (book cover)</span>
                <input v-model="editingStudent.dateOfNewBirth" type="date" :class="lifeclassFieldClass" />
              </label>
              <label class="block">
                <span :class="lifeclassLabelClass">Baptism date</span>
                <input v-model="editingStudent.baptismDate" type="date" :class="lifeclassFieldClass" />
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend class="mb-3 text-sm font-extrabold text-white">Notes</legend>
            <textarea
              v-model="editingStudent.notes"
              rows="3"
              aria-label="Pastoral or coordinator notes"
              :class="lifeclassFieldClass"
            />
          </fieldset>
        </form>

        <template #footer>
          <button
            type="button"
            class="rounded-[4px] border border-white/15 px-4 py-2.5 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
            @click="editingStudent = null"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-student-form"
            :disabled="saving"
            class="rounded-[4px] bg-brand px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
          >
            {{ saving ? 'Updating...' : 'Save Changes' }}
          </button>
        </template>
      </AdminModal>

      <!-- STUDENT PROGRESS REPORT CARD MODAL -->
      <AdminModal
        :open="Boolean(activeProgressStudentId !== null)"
        eyebrow="Student Report"
        :title="progressData?.student.fullName || 'Loading report...'"
        :subtitle="
          progressData
            ? `Cell Leader: ${progressData.student.cellLeaderName || 'Unassigned'}${progressData.student.phone ? ` · ${progressData.student.phone}` : ''}`
            : ''
        "
        size="xl"
        @close="closeProgress"
      >
        <template #badges>
          <span v-if="progressData" class="text-[11px] text-white/55">
            {{ progressData.student.studentCode }}
          </span>
          <span
            v-if="progressData?.student.gender === 'male'"
            class="rounded-[4px] border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-extrabold capitalize text-sky-300"
          >
            Male
          </span>
          <span
            v-else-if="progressData?.student.gender === 'female'"
            class="rounded-[4px] border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-extrabold capitalize text-violet-300"
          >
            Female
          </span>
        </template>

        <template #header-actions>
          <button
            v-if="canEditStudents && progressData"
            type="button"
            class="h-11 rounded-[4px] border border-white/15 px-4 text-xs font-extrabold text-white/80 hover:border-brand hover:text-brand cursor-pointer sm:h-9"
            @click="openEditFromProgress"
          >
            Edit
          </button>
        </template>

        <p v-if="progressLoading" class="py-8 text-center text-xs font-semibold text-white/65">
          Loading student attendance &amp; activity report card...
        </p>

        <div v-else-if="progressData" class="space-y-5">
          <!-- KPI Strip -->
          <div class="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            <div class="rounded-[4px] border border-white/10 bg-black/40 p-3 sm:p-4">
              <p class="text-xs font-bold text-white/65">
                Attendance
              </p>
              <p class="mt-1 text-xl font-extrabold tabular-nums text-white sm:text-2xl">
                {{ progressData.metrics.sessionsAttended }} / {{ progressData.metrics.totalSessions }}
                <span
                  v-if="progressData.metrics.attendancePercent !== null"
                  :class="[
                    'ml-1 text-sm font-extrabold',
                    lifeclassAttendanceTextClass(progressData.metrics.attendancePercent),
                  ]"
                >
                  ({{ progressData.metrics.attendancePercent }}%)
                </span>
              </p>
              <p class="mt-1 text-[11px] text-white/55">
                {{
                  progressData.metrics.sessionsHeld > 0
                    ? `${progressData.metrics.sessionsHeld} held${progressData.metrics.lateCount ? ` · ${progressData.metrics.lateCount} late` : ''} · ${progressData.metrics.absentCount} absent`
                    : 'No sessions recorded yet'
                }}
              </p>
            </div>

            <div class="rounded-[4px] border border-white/10 bg-black/40 p-3 sm:p-4">
              <p class="text-xs font-bold text-white/65">
                Grade (75% to pass)
              </p>
              <div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <p class="text-xl font-extrabold tabular-nums text-white sm:text-2xl">
                  {{ progressData.metrics.gradePercent !== null ? `${progressData.metrics.gradePercent}%` : '—' }}
                </p>
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
                    standingBadgeClass(progressData.metrics.standing),
                  ]"
                >
                  {{ standingLabel(progressData.metrics.standing) }}
                </span>
              </div>
              <p class="mt-1 text-[11px] text-white/55">
                {{
                  progressData.metrics.maxPossibleScore > 0
                    ? `${progressData.metrics.earnedScore} / ${progressData.metrics.maxPossibleScore} total pts`
                    : 'No graded activities yet'
                }}
              </p>
            </div>

            <div class="rounded-[4px] border border-white/10 bg-black/40 p-3 sm:p-4">
              <p class="text-xs font-bold text-white/65">
                Workbook boxes
              </p>
              <p class="mt-1 text-xl font-extrabold tabular-nums text-white sm:text-2xl">
                {{ progressData.metrics.activitiesChecked }} / {{ progressData.metrics.totalActivities }}
              </p>
              <p class="mt-1 text-[11px] text-white/55">
                {{ progressData.metrics.activitiesSubmitted }} submitted or checked
              </p>
            </div>

            <div class="rounded-[4px] border border-white/10 bg-black/40 p-3 sm:p-4">
              <p class="text-xs font-bold text-white/65">
                Milestones
              </p>
              <div class="mt-2 flex flex-wrap gap-1.5">
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
                    progressData.student.bookReceived
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/15 bg-white/5 text-white/55',
                  ]"
                >
                  {{ progressData.student.bookReceived ? 'Book Issued' : 'Book Pending' }}
                </span>
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
                    progressData.student.encounterAttended
                      ? 'border-brand/45 bg-brand/15 text-brand'
                      : 'border-white/15 bg-white/5 text-white/55',
                  ]"
                >
                  {{ progressData.student.encounterAttended ? 'Encounter ✓' : 'Encounter Pending' }}
                </span>
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
                    progressData.student.baptized
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                      : progressData.student.baptismReady
                        ? 'border-sky-400/45 bg-sky-500/15 text-sky-300'
                        : 'border-white/15 bg-white/5 text-white/55',
                  ]"
                >
                  {{
                    progressData.student.baptized
                      ? 'Baptized ✓'
                      : progressData.student.baptismReady
                        ? 'Day 62 Ready'
                        : 'Baptism In Progress'
                  }}
                </span>
              </div>
            </div>
          </div>

          <!-- 2-Column Detailed Breakdown -->
          <div class="grid gap-5 lg:grid-cols-2">
            <!-- 11-Session Attendance Log -->
            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <p class="text-sm font-extrabold text-white">
                Attendance
              </p>
              <div class="mt-3 divide-y divide-white/8">
                <div
                  v-for="sess in progressData.sessions"
                  :key="sess.sessionId"
                  class="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div class="min-w-0">
                    <p class="font-bold text-white">{{ sess.title }}</p>
                    <p class="text-[11px] text-white/55">
                      {{ formatLifeclassDate(sess.sessionDate) }}
                      <span v-if="sess.remarks"> · {{ sess.remarks }}</span>
                    </p>
                  </div>
                  <span
                    :class="[
                      'shrink-0 rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
                      attendancePillClass(sess.status),
                    ]"
                  >
                    {{ sess.status || 'Not Recorded' }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Book & Activity Grades -->
            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <p class="text-sm font-extrabold text-white">Workbook</p>
              <p
                v-if="progressData.activities.length === 0"
                class="mt-3 text-xs text-white/55"
              >
                No activities assigned to this batch yet.
              </p>
              <template v-if="reportBook.days.length > 0">
                <dl class="mt-3 grid grid-cols-3 gap-2">
                  <div v-for="part in reportBook.totals" :key="part.id">
                    <dt class="text-[11px] font-bold text-white/65">{{ part.label }}</dt>
                    <dd class="text-sm font-extrabold tabular-nums text-white">
                      {{ part.total > 0 ? `${part.done} of ${part.total}` : 'Not recorded' }}
                    </dd>
                  </div>
                </dl>
                <ul class="mt-2 divide-y divide-white/8">
                  <li v-for="day in reportBook.days" :key="day.dayNumber" class="py-2.5 text-xs">
                    <p class="font-bold text-white">
                      {{ day.devotion?.title || `Day ${day.dayNumber}` }}
                    </p>
                    <p class="mt-1.5 flex flex-wrap gap-1.5">
                      <span
                        v-for="chip in LIFECLASS_WORKBOOK_PARTS.map((part) =>
                          bookPartChip(part.label, day[part.id]),
                        )"
                        :key="chip.spoken"
                        :class="[
                          'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold tabular-nums',
                          chip.class,
                        ]"
                      >
                        <span aria-hidden="true">{{ chip.text }}</span>
                        <span class="sr-only">{{ chip.spoken }}</span>
                      </span>
                    </p>
                    <p v-if="day.devotion?.answerText" class="mt-1 text-[11px] text-white/65">
                      Answer: {{ day.devotion.answerText }}
                    </p>
                    <p v-if="day.devotion?.remarks" class="mt-1 text-[11px] text-white/55">
                      Remarks: {{ day.devotion.remarks }}
                    </p>
                  </li>
                </ul>
              </template>

              <p v-if="reportBook.extras.length > 0" class="mt-4 text-sm font-extrabold text-white">
                Extra tasks
              </p>
              <div v-if="reportBook.extras.length > 0" class="mt-1 divide-y divide-white/8">
                <div
                  v-for="act in reportBook.extras"
                  :key="act.activityId"
                  class="space-y-1 py-2.5 text-xs"
                >
                  <div class="flex items-center justify-between gap-2">
                    <p class="font-bold text-white">
                      {{ act.title }}
                      <span class="block text-[11px] font-normal text-white/55">
                        Week {{ act.weekNumber }}
                      </span>
                    </p>
                    <div class="flex shrink-0 items-center gap-2">
                      <span class="text-[11px] font-extrabold text-white">
                        {{ act.score !== null ? `${act.score}/${act.maxScore}` : `—/${act.maxScore}` }}
                      </span>
                      <span
                        :class="[
                          'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
                          activityStatusClass(act.status),
                        ]"
                      >
                        {{ act.status.replace('_', ' ') }}
                      </span>
                    </div>
                  </div>
                  <p v-if="act.answerText" class="text-[11px] text-white/65">
                    Answer: {{ act.answerText }}
                  </p>
                  <p v-if="act.remarks" class="text-[11px] text-white/55">
                    Remarks: {{ act.remarks }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </AdminModal>
    </template>
  </div>
</template>
