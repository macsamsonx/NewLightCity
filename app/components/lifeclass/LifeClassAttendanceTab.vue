<script setup lang="ts">
import type {
  LifeClassAttendanceRecord,
  LifeClassAttendanceStatus,
  LifeClassSession,
  LifeClassStudent,
  LifeClassStudentGender,
} from '../../../shared/types/admin'
import LifeClassGenderFilter from './LifeClassGenderFilter.vue'

const props = defineProps<{
  batchId: number | null
  batchName: string
  canTakeAttendance: boolean
}>()

const emit = defineEmits<{
  refreshOverview: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
}>()

const sessions = ref<LifeClassSession[]>([])
const students = ref<LifeClassStudent[]>([])
const records = ref<LifeClassAttendanceRecord[]>([])
const selectedSessionId = ref<number | null>(null)
const loading = ref(false)
const saving = ref(false)
const genderFilter = ref<'all' | LifeClassStudentGender>('all')

const draftStatus = reactive<Record<number, LifeClassAttendanceStatus>>({})
const draftRemarks = reactive<Record<number, string>>({})

const selectedSession = computed(
  () => sessions.value.find((s) => s.id === selectedSessionId.value) || null,
)

const visibleStudents = computed(() =>
  genderFilter.value === 'all'
    ? students.value
    : students.value.filter((s) => s.gender === genderFilter.value),
)

function extractError(err: unknown, fallback: string): string {
  return (err as { data?: { statusMessage?: string } })?.data?.statusMessage || fallback
}

function hydrateDraftForSession() {
  if (!selectedSessionId.value) return
  const map = new Map<number, LifeClassAttendanceRecord>()
  for (const r of records.value) {
    if (r.sessionId === selectedSessionId.value) {
      map.set(r.studentId, r)
    }
  }
  for (const s of students.value) {
    const existing = map.get(s.id)
    draftStatus[s.id] = existing ? existing.status : 'present'
    draftRemarks[s.id] = existing?.remarks || ''
  }
}

async function loadAttendance() {
  if (!props.batchId) {
    sessions.value = []
    students.value = []
    records.value = []
    selectedSessionId.value = null
    return
  }
  loading.value = true
  try {
    const res = await $fetch<{
      sessions: LifeClassSession[]
      students: LifeClassStudent[]
      records: LifeClassAttendanceRecord[]
    }>('/api/lifeclass/attendance', {
      query: { batchId: props.batchId },
    })
    sessions.value = res.sessions
    students.value = res.students
    records.value = res.records
    if (
      !selectedSessionId.value ||
      !res.sessions.some((s) => s.id === selectedSessionId.value)
    ) {
      selectedSessionId.value = res.sessions[0]?.id || null
    }
    hydrateDraftForSession()
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Unable to load attendance data.') })
  } finally {
    loading.value = false
  }
}

watch(
  () => props.batchId,
  () => {
    genderFilter.value = 'all'
    loadAttendance()
  },
  { immediate: true },
)
watch(selectedSessionId, hydrateDraftForSession)

function markAll(status: LifeClassAttendanceStatus) {
  for (const s of visibleStudents.value) {
    draftStatus[s.id] = status
  }
}

function hasUnsavedEdit(studentId: number): boolean {
  const saved = records.value.find(
    (r) => r.sessionId === selectedSessionId.value && r.studentId === studentId,
  )
  return (
    draftStatus[studentId] !== (saved?.status || 'present') ||
    (draftRemarks[studentId] || '') !== (saved?.remarks || '')
  )
}

async function saveAttendance() {
  if (!props.batchId || !selectedSessionId.value || visibleStudents.value.length === 0) return
  saving.value = true
  try {
    // Unrecorded students default to "present", so students hidden by the gender filter
    // are only saved if someone actually edited them.
    const visibleIds = new Set(visibleStudents.value.map((s) => s.id))
    const toSave = students.value.filter((s) => visibleIds.has(s.id) || hasUnsavedEdit(s.id))
    const entries = toSave.map((s) => ({
      studentId: s.id,
      status: draftStatus[s.id] || 'present',
      remarks: draftRemarks[s.id] || '',
    }))
    const res = await $fetch<{ ok: boolean; presentCount: number; totalCount: number }>(
      '/api/lifeclass/attendance',
      {
        method: 'PUT',
        body: {
          batchId: props.batchId,
          sessionId: selectedSessionId.value,
          entries,
        },
      },
    )
    await loadAttendance()
    emit('refreshOverview')
    emit('notice', {
      type: 'success',
      text: `Saved attendance: ${res.presentCount}/${res.totalCount} present or late.`,
    })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to save attendance.') })
  } finally {
    saving.value = false
  }
}

function sessionRecordCount(sessionId: number): { present: number; recorded: number } {
  const recs = records.value.filter((r) => r.sessionId === sessionId)
  return {
    present: recs.filter((r) => r.status === 'present' || r.status === 'late').length,
    recorded: recs.length,
  }
}

function lookupRecord(sessionId: number, studentId: number): LifeClassAttendanceStatus | null {
  const found = records.value.find((r) => r.sessionId === sessionId && r.studentId === studentId)
  return found ? found.status : null
}

function statusPillClass(status: LifeClassAttendanceStatus | null): string {
  if (status === 'present') return 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
  if (status === 'late') return 'border-amber-400/50 bg-amber-500/20 text-amber-300'
  if (status === 'absent') return 'border-red-400/50 bg-red-500/20 text-red-300'
  if (status === 'excused') return 'border-sky-400/50 bg-sky-500/20 text-sky-300'
  return 'border-white/15 bg-white/5 text-white/40'
}

defineExpose({ loadAttendance })
</script>

<template>
  <div class="space-y-6">
    <div
      v-if="!batchId"
      class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
    >
      Select or create a LifeClass batch first to manage weekly &amp; Encounter attendance.
    </div>

    <div v-else-if="loading" class="text-sm text-white/60">Loading 11 milestone sessions...</div>

    <div v-else class="grid gap-6 lg:grid-cols-[310px_1fr]">
      <!-- Left Session Selector (11 Milestone Sessions) -->
      <aside class="space-y-2">
        <p class="px-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
          11 Milestone Sessions
        </p>
        <button
          v-for="sess in sessions"
          :key="sess.id"
          type="button"
          :class="[
            'w-full rounded-[4px] border p-3.5 text-left transition cursor-pointer',
            selectedSessionId === sess.id
              ? 'border-brand bg-[#1a140c]'
              : sess.sessionType === 'encounter'
                ? 'border-brand/35 bg-[#120f0b] hover:border-brand/60'
                : 'border-white/10 bg-[#111111] hover:border-white/25',
          ]"
          @click="selectedSessionId = sess.id"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-brand">
              {{
                sess.sessionType === 'encounter'
                  ? 'ENCOUNTER'
                  : sess.sessionType === 'graduation'
                    ? 'GRADUATION'
                    : `WEEK ${sess.weekNumber}`
              }}
            </span>
            <span class="text-[10px] font-bold text-white/50">
              {{ sessionRecordCount(sess.id).recorded > 0
                ? `${sessionRecordCount(sess.id).present}/${students.length} present`
                : sess.sessionDate || 'TBD' }}
            </span>
          </div>
          <p class="mt-1 text-xs font-extrabold text-white">{{ sess.title }}</p>
        </button>
      </aside>

      <!-- Right Roll-Call Sheet -->
      <section class="space-y-4">
        <div
          v-if="selectedSession"
          class="rounded-[6px] border border-white/10 bg-[#111111] p-5"
        >
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                {{ batchName }} · Session #{{ selectedSession.sessionNumber }}
              </p>
              <h2 class="mt-1 text-lg font-extrabold text-white">{{ selectedSession.title }}</h2>
              <p class="mt-0.5 text-xs text-white/55">
                Scheduled Date: {{ selectedSession.sessionDate || 'Not set' }}
              </p>
              <p
                v-if="selectedSession.sessionType === 'encounter'"
                class="mt-2 text-xs font-semibold text-brand"
              >
                Marking students Present or Late on Encounter Weekend automatically updates their
                Encounter Attended milestone.
              </p>
            </div>

            <div v-if="canTakeAttendance && visibleStudents.length > 0" class="flex flex-wrap gap-2">
              <button
                type="button"
                class="rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                @click="markAll('present')"
              >
                {{
                  genderFilter === 'all'
                    ? 'Mark All Present'
                    : `Mark All ${genderFilter} Present`
                }}
              </button>
              <button
                type="button"
                :disabled="saving"
                class="rounded-[4px] bg-brand px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                @click="saveAttendance"
              >
                {{ saving ? 'Saving...' : 'Save Session Attendance' }}
              </button>
            </div>
          </div>

          <p
            v-if="students.length === 0"
            class="mt-5 rounded-[4px] border border-white/10 bg-black/40 p-6 text-sm text-white/55"
          >
            Enroll students in this batch first to take attendance.
          </p>

          <!-- Gender Filter -->
          <div v-if="students.length > 0" class="mt-5 flex flex-wrap items-center gap-3">
            <LifeClassGenderFilter v-model="genderFilter" :students="students" />
            <p
              v-if="canTakeAttendance && genderFilter !== 'all' && visibleStudents.length > 0"
              class="text-xs text-white/55"
            >
              Save records the {{ genderFilter }} students, plus any changes you made to others.
            </p>
          </div>

          <p
            v-if="students.length > 0 && visibleStudents.length === 0"
            class="mt-5 rounded-[4px] border border-white/10 bg-black/40 p-6 text-sm text-white/55"
          >
            No {{ genderFilter }} students in this batch. Set a student's gender in the Students tab.
          </p>

          <!-- Roll-Call Rows -->
          <div
            v-if="visibleStudents.length > 0"
            class="mt-5 divide-y divide-white/10 border-t border-white/10"
          >
            <div
              v-for="st in visibleStudents"
              :key="st.id"
              class="flex flex-col justify-between gap-3 py-3.5 md:flex-row md:items-center"
            >
              <div>
                <p class="text-sm font-extrabold text-white">{{ st.fullName }}</p>
                <p class="text-[11px] text-white/45">
                  {{ st.studentCode }}
                  <span v-if="st.cellLeaderName"> · Cell Leader: {{ st.cellLeaderName }}</span>
                </p>
              </div>

              <!-- Editable Roll-Call Buttons (Admin & Coordinator) -->
              <div v-if="canTakeAttendance" class="flex flex-wrap items-center gap-2">
                <div class="inline-flex gap-1">
                  <button
                    v-for="opt in (['present', 'late', 'absent', 'excused'] as const)"
                    :key="opt"
                    type="button"
                    :class="[
                      'rounded-[4px] border px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] transition cursor-pointer',
                      draftStatus[st.id] === opt
                        ? statusPillClass(opt)
                        : 'border-white/15 bg-black/40 text-white/55 hover:text-white',
                    ]"
                    @click="draftStatus[st.id] = opt"
                  >
                    {{ opt }}
                  </button>
                </div>
                <input
                  v-model="draftRemarks[st.id]"
                  type="text"
                  placeholder="Remarks..."
                  class="w-40 rounded-[4px] border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white focus:border-brand focus:outline-none"
                />
              </div>

              <!-- Read-Only Badge (Pastor) -->
              <div v-else class="flex items-center gap-3">
                <span
                  :class="[
                    'rounded-[4px] border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em]',
                    statusPillClass(lookupRecord(selectedSession.id, st.id)),
                  ]"
                >
                  {{ lookupRecord(selectedSession.id, st.id) || 'Not Recorded' }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
