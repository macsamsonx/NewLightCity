<script setup lang="ts">
import type {
  LifeClassActivityRecordStatus,
  LifeClassAttendanceStatus,
  LifeClassStudent,
  LifeClassStudentGender,
  LifeClassStudentProgressPayload,
  LifeClassStudentStanding,
  LifeClassStudentStatus,
} from '../../../shared/types/admin'
import AdminModal from '../admin/AdminModal.vue'
import AdminActionMenu, { type AdminActionMenuItem } from '../admin/AdminActionMenu.vue'

const props = defineProps<{
  batchId: number | null
  batchName: string
  canEditStudents: boolean
  canDeleteRecords: boolean
}>()

const emit = defineEmits<{
  refreshOverview: []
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
const genderCounts = ref({ total: 0, male: 0, female: 0 })
const batchSummary = ref<{
  avgAttendance: number | null
  avgGrade: number | null
  atRiskCount: number
  sessionsHeld: number
  totalSessions: number
}>({
  avgAttendance: null,
  avgGrade: null,
  atRiskCount: 0,
  sessionsHeld: 0,
  totalSessions: 11,
})

const loading = ref(false)
const searchQuery = ref('')
const genderFilter = ref<'all' | LifeClassStudentGender>('all')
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
  if (!props.batchId) {
    students.value = []
    genderCounts.value = { total: 0, male: 0, female: 0 }
    batchSummary.value = {
      avgAttendance: null,
      avgGrade: null,
      atRiskCount: 0,
      sessionsHeld: 0,
      totalSessions: 11,
    }
    return
  }
  loading.value = true
  try {
    const res = await $fetch<{
      students: LifeClassStudent[]
      counts?: { total: number; male: number; female: number }
      summary?: {
        avgAttendance: number | null
        avgGrade: number | null
        atRiskCount: number
        sessionsHeld: number
        totalSessions: number
      }
    }>('/api/lifeclass/students', {
      query: {
        batchId: props.batchId,
        q: searchQuery.value.trim() || undefined,
        gender: genderFilter.value !== 'all' ? genderFilter.value : undefined,
      },
    })
    students.value = res.students
    genderCounts.value = res.counts || {
      total: res.students.length,
      male: res.students.filter((s) => s.gender === 'male').length,
      female: res.students.filter((s) => s.gender === 'female').length,
    }
    if (res.summary) {
      batchSummary.value = res.summary
    }
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Unable to load students.') })
  } finally {
    loading.value = false
  }
}

watch(
  () => props.batchId,
  () => {
    editingStudent.value = null
    progressData.value = null
    activeProgressStudentId.value = null
    genderFilter.value = 'all'
    fetchStudents()
  },
  { immediate: true },
)

watch(genderFilter, () => {
  fetchStudents()
})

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
  return 'border-white/15 bg-white/5 text-white/50'
}

function standingLabel(standing: LifeClassStudentStanding): string {
  if (standing === 'excellent') return 'Excellent'
  if (standing === 'passing') return 'Passing'
  if (standing === 'at_risk') return 'Needs Follow-up'
  return 'Ungraded'
}

function attendanceBarClass(pct: number | null): string {
  if (pct === null) return 'bg-white/20'
  if (pct >= 80) return 'bg-emerald-500'
  if (pct >= 60) return 'bg-amber-500'
  return 'bg-red-500'
}

function attendanceTextClass(pct: number | null): string {
  if (pct === null) return 'text-white/50'
  if (pct >= 80) return 'text-emerald-300'
  if (pct >= 60) return 'text-amber-300'
  return 'text-red-300'
}

function attendanceChipClass(pct: number | null): string {
  if (pct === null) return 'border-white/15 bg-white/8 text-white/60'
  if (pct >= 80) return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
  if (pct >= 60) return 'border-amber-400/45 bg-amber-500/15 text-amber-300'
  return 'border-red-500/45 bg-red-500/15 text-red-300'
}

function attendancePillClass(status: LifeClassAttendanceStatus | null): string {
  if (status === 'present') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (status === 'late') return 'border-amber-400/45 bg-amber-500/15 text-amber-300'
  if (status === 'absent') return 'border-red-400/45 bg-red-500/15 text-red-300'
  if (status === 'excused') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  return 'border-white/15 bg-white/5 text-white/45'
}

function activityStatusClass(status: LifeClassActivityRecordStatus): string {
  if (status === 'checked') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (status === 'submitted') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  if (status === 'needs_revision') return 'border-amber-400/45 bg-amber-500/15 text-amber-300'
  return 'border-white/15 bg-white/5 text-white/50'
}

defineExpose({ fetchStudents })
</script>

<template>
  <div class="space-y-6">
    <div
      v-if="!batchId"
      class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
    >
      Select or create a LifeClass batch first to manage students.
    </div>

    <template v-else>
      <!-- Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
            Roster, Attendance &amp; Activity Grades
          </p>
          <div class="mt-0.5 flex flex-wrap items-center gap-2">
            <h2 class="text-lg font-extrabold text-white">
              {{ batchName }} · {{ genderCounts.total }} Students
            </h2>
            <span class="rounded-[4px] border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-sky-300">
              {{ genderCounts.male }} Male
            </span>
            <span class="rounded-[4px] border border-violet-400/35 bg-violet-500/12 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-violet-300">
              {{ genderCounts.female }} Female
            </span>
            <span
              v-if="batchSummary.avgAttendance !== null"
              :class="[
                'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em]',
                attendanceChipClass(batchSummary.avgAttendance),
              ]"
            >
              Avg Attendance {{ batchSummary.avgAttendance }}%
            </span>
            <span
              v-if="batchSummary.avgGrade !== null"
              :class="[
                'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em]',
                standingBadgeClass(
                  batchSummary.avgGrade >= 85
                    ? 'excellent'
                    : batchSummary.avgGrade >= 75
                      ? 'passing'
                      : 'at_risk',
                ),
              ]"
            >
              Avg Grade {{ batchSummary.avgGrade }}%
            </span>
            <span
              v-if="batchSummary.atRiskCount > 0"
              class="rounded-[4px] border border-red-500/45 bg-red-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-red-300"
            >
              {{ batchSummary.atRiskCount }} Needs Follow-up
            </span>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <!-- Gender Filter -->
          <div class="inline-flex rounded-[4px] border border-white/15 bg-[#111111] p-0.5">
            <button
              v-for="opt in ([
                { id: 'all', label: 'All' },
                { id: 'male', label: 'Male' },
                { id: 'female', label: 'Female' },
              ] as const)"
              :key="opt.id"
              type="button"
              :class="[
                'rounded-[3px] px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] transition cursor-pointer',
                genderFilter === opt.id
                  ? 'bg-brand text-ink'
                  : 'text-white/65 hover:text-white',
              ]"
              @click="genderFilter = opt.id"
            >
              {{ opt.label }}
            </button>
          </div>

          <div class="flex gap-2">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Search name, code, cell leader..."
              class="w-52 rounded-[4px] border border-white/15 bg-[#111111] px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
              @keyup.enter="fetchStudents"
            />
            <button
              type="button"
              class="rounded-[4px] border border-white/15 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/80 hover:border-brand hover:text-brand cursor-pointer"
              @click="fetchStudents"
            >
              Search
            </button>
          </div>

          <button
            v-if="canEditStudents"
            type="button"
            class="rounded-[4px] bg-brand px-4 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
            @click="showAddModal = true"
          >
            + Enroll Student
          </button>
        </div>
      </div>

      <!-- Student Table (Clean, Full-Width, Zero Layout Jump) -->
      <p v-if="loading" class="text-sm text-white/60">Loading students...</p>
      <p
        v-else-if="students.length === 0"
        class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/55"
      >
        No students match the current filter in this batch.
      </p>

      <div v-else class="overflow-x-auto rounded-[6px] border border-white/10 bg-[#111111]">
        <table class="w-full min-w-[980px] border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-white/10 bg-black/40 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/55">
              <th class="px-4 py-3">Student</th>
              <th class="px-3 py-3">Gender</th>
              <th class="px-3 py-3">Cell Leader</th>
              <th class="px-3 py-3">Total Attendance</th>
              <th class="px-3 py-3">Grade (Activities)</th>
              <th class="px-3 py-3">Milestones</th>
              <th class="px-3 py-3">Status</th>
              <th class="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/8">
            <tr v-for="s in students" :key="s.id" class="hover:bg-white/[0.02]">
              <td class="px-4 py-3.5">
                <button
                  type="button"
                  class="text-left font-extrabold text-white hover:text-brand hover:underline cursor-pointer"
                  @click="openStudentProgress(s.id)"
                >
                  {{ s.fullName }}
                </button>
                <p class="mt-0.5 font-mono text-[10px] text-white/45">
                  {{ s.studentCode }}
                  <span v-if="s.phone"> · {{ s.phone }}</span>
                </p>
              </td>

              <td class="px-3 py-3.5">
                <span
                  v-if="s.gender === 'male'"
                  class="rounded-[4px] border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-sky-300"
                >
                  Male
                </span>
                <span
                  v-else-if="s.gender === 'female'"
                  class="rounded-[4px] border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-violet-300"
                >
                  Female
                </span>
                <span v-else class="text-white/35">—</span>
              </td>

              <td class="px-3 py-3.5 text-white/75">
                {{ s.cellLeaderName || '—' }}
                <p v-if="s.invitedBy" class="text-[10px] text-white/40">via {{ s.invitedBy }}</p>
              </td>

              <!-- Total Attendance -->
              <td class="px-3 py-3.5">
                <div v-if="s.metrics" class="w-32 space-y-1">
                  <div class="flex items-baseline justify-between gap-2">
                    <span class="font-extrabold text-white">
                      {{ s.metrics.sessionsAttended }} / {{ s.metrics.totalSessions }}
                    </span>
                    <span
                      :class="[
                        'font-mono text-[10px] font-extrabold',
                        attendanceTextClass(s.metrics.attendancePercent),
                      ]"
                    >
                      {{ s.metrics.attendancePercent !== null ? `${s.metrics.attendancePercent}%` : '—' }}
                    </span>
                  </div>
                  <div class="h-1.5 w-full overflow-hidden rounded-[2px] bg-white/10">
                    <div
                      :class="['h-full transition-all', attendanceBarClass(s.metrics.attendancePercent)]"
                      :style="{ width: `${s.metrics.attendancePercent ?? 0}%` }"
                    />
                  </div>
                  <p class="text-[10px] text-white/45">
                    {{
                      s.metrics.sessionsHeld > 0
                        ? `${s.metrics.sessionsHeld} held${s.metrics.lateCount ? ` · ${s.metrics.lateCount} late` : ''}${s.metrics.absentCount ? ` · ${s.metrics.absentCount} abs` : ''}`
                        : 'Not recorded'
                    }}
                  </p>
                </div>
              </td>

              <!-- Grade (Activities-Only) -->
              <td class="px-3 py-3.5">
                <div v-if="s.metrics" class="space-y-1">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span
                      :class="[
                        'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em]',
                        standingBadgeClass(s.metrics.standing),
                      ]"
                    >
                      {{
                        s.metrics.gradePercent !== null
                          ? `${s.metrics.gradePercent}% · ${standingLabel(s.metrics.standing)}`
                          : 'Ungraded'
                      }}
                    </span>
                  </div>
                  <p class="text-[10px] text-white/45">
                    <template v-if="s.metrics.maxPossibleScore > 0">
                      {{ s.metrics.earnedScore }}/{{ s.metrics.maxPossibleScore }} pts ·
                      {{ s.metrics.activitiesChecked }}/{{ s.metrics.totalActivities }} checked
                    </template>
                    <template v-else-if="s.metrics.totalActivities > 0">
                      0/{{ s.metrics.totalActivities }} checked
                    </template>
                    <template v-else>No activities yet</template>
                  </p>
                </div>
              </td>

              <!-- Milestones -->
              <td class="px-3 py-3.5">
                <div class="flex flex-wrap gap-1">
                  <span
                    :class="[
                      'rounded-[4px] border px-1.5 py-0.5 text-[9px] font-extrabold uppercase',
                      s.bookReceived
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/15 bg-white/5 text-white/45',
                    ]"
                  >
                    {{ s.bookReceived ? 'Book ✓' : 'No Book' }}
                  </span>
                  <span
                    :class="[
                      'rounded-[4px] border px-1.5 py-0.5 text-[9px] font-extrabold uppercase',
                      s.encounterAttended
                        ? 'border-brand/45 bg-brand/15 text-brand'
                        : 'border-white/15 bg-white/5 text-white/45',
                    ]"
                  >
                    {{ s.encounterAttended ? 'Encounter ✓' : 'Encounter —' }}
                  </span>
                  <span
                    :class="[
                      'rounded-[4px] border px-1.5 py-0.5 text-[9px] font-extrabold uppercase',
                      s.baptized
                        ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-300'
                        : s.baptismReady
                          ? 'border-sky-400/45 bg-sky-500/15 text-sky-300'
                          : 'border-white/15 bg-white/5 text-white/45',
                    ]"
                  >
                    {{ s.baptized ? 'Baptized ✓' : s.baptismReady ? 'Day 62 ✓' : 'Baptism —' }}
                  </span>
                </div>
              </td>

              <td class="px-3 py-3.5">
                <span class="rounded-[4px] bg-white/10 px-2 py-0.5 text-[10px] font-extrabold uppercase text-white/80">
                  {{ s.status }}
                </span>
              </td>

              <td class="px-4 py-3.5 text-right whitespace-nowrap">
                <div class="inline-flex flex-nowrap items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="rounded-[4px] border border-brand/45 bg-brand/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-brand transition hover:bg-brand hover:text-ink cursor-pointer"
                    @click="openStudentProgress(s.id)"
                  >
                    Progress
                  </button>
                  <AdminActionMenu
                    :items="studentMenuItems"
                    :label="`More actions for ${s.fullName}`"
                    size="sm"
                    @select="handleStudentAction($event, s)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- ENROLL STUDENT MODAL -->
      <AdminModal
        :open="showAddModal && canEditStudents"
        eyebrow="New Enrollment"
        title="Enroll New LifeClass Student"
        :subtitle="`Adding student to ${batchName}`"
        size="lg"
        @close="showAddModal = false"
      >
        <form id="enroll-student-form" class="space-y-4" @submit.prevent="addStudent">
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Full Name *
              </label>
              <input
                v-model="newStudent.fullName"
                type="text"
                placeholder="Student full name"
                required
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Gender *
              </label>
              <select
                v-model="newStudent.gender"
                required
                aria-label="Gender"
                class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              >
                <option value="" disabled>Select Gender *</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Mobile / Phone
              </label>
              <input
                v-model="newStudent.phone"
                type="text"
                placeholder="Optional contact number"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Email (Optional)
              </label>
              <input
                v-model="newStudent.email"
                type="email"
                placeholder="Optional email"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Cell Leader Name
              </label>
              <input
                v-model="newStudent.cellLeaderName"
                type="text"
                placeholder="Cell leader"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Invited By
              </label>
              <input
                v-model="newStudent.invitedBy"
                type="text"
                placeholder="Inviter name"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Enrollment Status
              </label>
              <select
                v-model="newStudent.status"
                aria-label="Enrollment Status"
                class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="enrolled">Enrolled</option>
                <option value="graduated">Graduated</option>
                <option value="dropped">Dropped</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Notes (Optional)
              </label>
              <input
                v-model="newStudent.notes"
                type="text"
                placeholder="Any coordinator notes"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <label class="flex cursor-pointer items-center gap-2 rounded-[4px] border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs font-bold text-white/85">
            <input v-model="newStudent.bookReceived" type="checkbox" class="accent-brand" />
            <span>63-Day LifeClass Student Book Issued</span>
          </label>
        </form>

        <template #footer>
          <button
            type="button"
            class="rounded-[4px] border border-white/15 px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
            @click="showAddModal = false"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="enroll-student-form"
            :disabled="saving"
            class="rounded-[4px] bg-brand px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
          >
            {{ saving ? 'Saving...' : 'Save Student →' }}
          </button>
        </template>
      </AdminModal>

      <!-- EDIT STUDENT & MILESTONES MODAL -->
      <AdminModal
        :open="Boolean(editingStudent && canEditStudents)"
        :eyebrow="editingStudent?.studentCode || 'Edit Student'"
        :title="editingStudent ? `Edit Student & Milestones: ${editingStudent.fullName}` : 'Edit Student'"
        size="xl"
        @close="editingStudent = null"
      >
        <form
          v-if="editingStudent"
          id="edit-student-form"
          class="space-y-4"
          @submit.prevent="saveStudentEdit"
        >
          <div class="grid gap-3 md:grid-cols-4">
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/55">Full Name</label>
              <input
                v-model="editingStudent.fullName"
                type="text"
                required
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/55">Gender</label>
              <select
                v-model="editingStudent.gender"
                required
                class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2 text-sm text-white"
              >
                <option :value="null" disabled>Select Gender *</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/55">Phone</label>
              <input
                v-model="editingStudent.phone"
                type="text"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/55">Cell Leader</label>
              <input
                v-model="editingStudent.cellLeaderName"
                type="text"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div class="grid gap-4 rounded-[4px] border border-white/10 bg-black/35 p-4 md:grid-cols-3">
            <div class="space-y-2.5">
              <label class="flex items-center gap-2 text-xs font-bold text-white">
                <input v-model="editingStudent.bookReceived" type="checkbox" class="accent-brand" />
                63-Day Book Received
              </label>
              <label class="flex items-center gap-2 text-xs font-bold text-white">
                <input v-model="editingStudent.encounterAttended" type="checkbox" class="accent-brand" />
                Encounter Weekend Attended
              </label>
              <div>
                <label class="mb-1 block text-[10px] font-bold uppercase text-white/50">
                  Date of New Birth (Book Cover)
                </label>
                <input
                  v-model="editingStudent.dateOfNewBirth"
                  type="date"
                  class="w-full rounded-[4px] border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div class="space-y-2.5">
              <label class="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <input v-model="editingStudent.baptismReady" type="checkbox" class="accent-brand" />
                Day 62 Baptism Readiness Passed
              </label>
              <label class="flex items-center gap-2 text-xs font-bold text-emerald-300">
                <input v-model="editingStudent.baptized" type="checkbox" class="accent-brand" />
                Water Baptized
              </label>
              <div>
                <label class="mb-1 block text-[10px] font-bold uppercase text-white/50">
                  Water Baptism Date
                </label>
                <input
                  v-model="editingStudent.baptismDate"
                  type="date"
                  class="w-full rounded-[4px] border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div class="space-y-2.5">
              <div>
                <label class="mb-1 block text-[10px] font-bold uppercase text-white/50">
                  Enrollment Status
                </label>
                <select
                  v-model="editingStudent.status"
                  class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-2.5 py-2 text-xs text-white"
                >
                  <option value="enrolled">Enrolled</option>
                  <option value="active">Active</option>
                  <option value="graduated">Graduated</option>
                  <option value="dropped">Dropped</option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-[10px] font-bold uppercase text-white/50">
                  Pastoral / Coordinator Notes
                </label>
                <textarea
                  v-model="editingStudent.notes"
                  rows="2"
                  class="w-full rounded-[4px] border border-white/15 bg-black/60 px-2.5 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          </div>
        </form>

        <template #footer>
          <button
            type="button"
            class="rounded-[4px] border border-white/15 px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
            @click="editingStudent = null"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-student-form"
            :disabled="saving"
            class="rounded-[4px] bg-brand px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
          >
            {{ saving ? 'Updating...' : 'Save Student Milestones' }}
          </button>
        </template>
      </AdminModal>

      <!-- STUDENT PROGRESS REPORT CARD MODAL -->
      <AdminModal
        :open="Boolean(activeProgressStudentId !== null)"
        eyebrow="Student Progress Report Card"
        :title="progressData?.student.fullName || 'Loading Report Card...'"
        :subtitle="
          progressData
            ? `Cell Leader: ${progressData.student.cellLeaderName || 'Unassigned'}${progressData.student.phone ? ` · ${progressData.student.phone}` : ''}`
            : ''
        "
        size="xl"
        @close="closeProgress"
      >
        <template #badges>
          <span v-if="progressData" class="font-mono text-[11px] text-white/50">
            {{ progressData.student.studentCode }}
          </span>
          <span
            v-if="progressData?.student.gender === 'male'"
            class="rounded-[4px] border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-sky-300"
          >
            Male
          </span>
          <span
            v-else-if="progressData?.student.gender === 'female'"
            class="rounded-[4px] border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-violet-300"
          >
            Female
          </span>
        </template>

        <template #header-actions>
          <button
            v-if="canEditStudents && progressData"
            type="button"
            class="rounded-[4px] border border-white/15 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/80 hover:border-brand hover:text-brand cursor-pointer"
            @click="openEditFromProgress"
          >
            Edit Milestones
          </button>
        </template>

        <p v-if="progressLoading" class="py-8 text-center text-xs font-semibold text-white/65">
          Loading student attendance &amp; activity report card...
        </p>

        <div v-else-if="progressData" class="space-y-5">
          <!-- KPI Strip -->
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">
                Total Attendance
              </p>
              <p class="mt-1.5 text-2xl font-extrabold text-white">
                {{ progressData.metrics.sessionsAttended }} / {{ progressData.metrics.totalSessions }}
                <span
                  v-if="progressData.metrics.attendancePercent !== null"
                  :class="[
                    'ml-1 text-sm font-extrabold',
                    attendanceTextClass(progressData.metrics.attendancePercent),
                  ]"
                >
                  ({{ progressData.metrics.attendancePercent }}%)
                </span>
              </p>
              <p class="mt-1 text-[11px] text-white/50">
                {{
                  progressData.metrics.sessionsHeld > 0
                    ? `${progressData.metrics.sessionsHeld} held · ${progressData.metrics.lateCount} late · ${progressData.metrics.absentCount} absent`
                    : 'No sessions recorded yet'
                }}
              </p>
            </div>

            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">
                Activity Grade (75% Pass)
              </p>
              <div class="mt-1.5 flex items-center gap-2">
                <p class="text-2xl font-extrabold text-white">
                  {{ progressData.metrics.gradePercent !== null ? `${progressData.metrics.gradePercent}%` : '—' }}
                </p>
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
                    standingBadgeClass(progressData.metrics.standing),
                  ]"
                >
                  {{ standingLabel(progressData.metrics.standing) }}
                </span>
              </div>
              <p class="mt-1 text-[11px] text-white/50">
                {{
                  progressData.metrics.maxPossibleScore > 0
                    ? `${progressData.metrics.earnedScore} / ${progressData.metrics.maxPossibleScore} total pts`
                    : 'No graded activities yet'
                }}
              </p>
            </div>

            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">
                Book Activities Checked
              </p>
              <p class="mt-1.5 text-2xl font-extrabold text-white">
                {{ progressData.metrics.activitiesChecked }} / {{ progressData.metrics.totalActivities }}
              </p>
              <p class="mt-1 text-[11px] text-white/50">
                {{ progressData.metrics.activitiesSubmitted }} submitted or checked
              </p>
            </div>

            <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
              <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">
                Spiritual Milestones
              </p>
              <div class="mt-2 flex flex-wrap gap-1.5">
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
                    progressData.student.bookReceived
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/15 bg-white/5 text-white/45',
                  ]"
                >
                  {{ progressData.student.bookReceived ? 'Book Issued' : 'Book Pending' }}
                </span>
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
                    progressData.student.encounterAttended
                      ? 'border-brand/45 bg-brand/15 text-brand'
                      : 'border-white/15 bg-white/5 text-white/45',
                  ]"
                >
                  {{ progressData.student.encounterAttended ? 'Encounter ✓' : 'Encounter Pending' }}
                </span>
                <span
                  :class="[
                    'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
                    progressData.student.baptized
                      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                      : progressData.student.baptismReady
                        ? 'border-sky-400/45 bg-sky-500/15 text-sky-300'
                        : 'border-white/15 bg-white/5 text-white/45',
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
              <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                11-Session Attendance Log
              </p>
              <div class="mt-3 divide-y divide-white/8">
                <div
                  v-for="sess in progressData.sessions"
                  :key="sess.sessionId"
                  class="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div class="min-w-0">
                    <p class="truncate font-bold text-white">{{ sess.title }}</p>
                    <p class="text-[10px] text-white/45">
                      {{ sess.sessionDate || 'TBD' }}
                      <span v-if="sess.remarks"> · {{ sess.remarks }}</span>
                    </p>
                  </div>
                  <span
                    :class="[
                      'shrink-0 rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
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
              <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                Book &amp; Activity Grades ({{ progressData.activities.length }})
              </p>
              <p
                v-if="progressData.activities.length === 0"
                class="mt-3 text-xs text-white/50"
              >
                No activities assigned to this batch yet.
              </p>
              <div v-else class="mt-3 divide-y divide-white/8">
                <div
                  v-for="act in progressData.activities"
                  :key="act.activityId"
                  class="space-y-1 py-2.5 text-xs"
                >
                  <div class="flex items-center justify-between gap-2">
                    <p class="font-bold text-white">
                      <span class="text-brand">W{{ act.weekNumber }}</span>
                      <span v-if="act.dayNumber" class="text-white/50"> · D{{ act.dayNumber }}</span>
                      — {{ act.title }}
                    </p>
                    <div class="flex shrink-0 items-center gap-2">
                      <span class="font-mono text-[11px] font-extrabold text-white">
                        {{ act.score !== null ? `${act.score}/${act.maxScore}` : `—/${act.maxScore}` }}
                      </span>
                      <span
                        :class="[
                          'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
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
                  <p v-if="act.remarks" class="text-[11px] text-white/50">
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
