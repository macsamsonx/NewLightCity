<script setup lang="ts">
import type {
  LifeClassActivity,
  LifeClassActivityRecord,
  LifeClassActivityRecordStatus,
  LifeClassStudent,
  LifeClassStudentGender,
  LifeClassWeekChecksPayload,
  LifeClassWeekDaySlot,
} from '../../../shared/types/admin'
import AdminModal from '../admin/AdminModal.vue'
import AdminActionMenu, { type AdminActionMenuItem } from '../admin/AdminActionMenu.vue'
import LifeClassGenderFilter from './LifeClassGenderFilter.vue'

const props = withDefaults(
  defineProps<{
    batchId: number | null
    batchName: string
    initialWeek?: number
    canManageActivities: boolean
    canDeleteRecords: boolean
  }>(),
  {
    initialWeek: 1,
  },
)

const emit = defineEmits<{
  refreshOverview: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
}>()

const { openConfirm } = useConfirmDialog()

const activityMenuItems = computed<AdminActionMenuItem[]>(() => {
  const items: AdminActionMenuItem[] = []
  if (props.canManageActivities) {
    items.push({ id: 'edit', label: 'Edit Activity', icon: 'edit' })
  }
  if (props.canDeleteRecords) {
    items.push({
      id: 'delete',
      label: 'Delete Activity',
      icon: 'delete',
      tone: 'danger',
      dividerBefore: items.length > 0,
    })
  }
  return items
})

function handleActivityAction(actionId: string, act: LifeClassActivity) {
  if (actionId === 'edit') {
    editingActivity.value = { ...act }
  } else if (actionId === 'delete') {
    deleteActivity(act)
  }
}

const selectedWeek = ref<number>(props.initialWeek || 1)
const weekData = ref<LifeClassWeekChecksPayload | null>(null)
const loading = ref(false)
const savingWeek = ref(false)
const dirty = ref(false)

interface MatrixRow {
  student: LifeClassStudent
  checkedDays: boolean[]
}
const matrixRows = ref<MatrixRow[]>([])

const genderFilter = ref<'all' | LifeClassStudentGender>('all')
const matrixStudents = computed(() => matrixRows.value.map((row) => row.student))
const visibleRows = computed(() =>
  genderFilter.value === 'all'
    ? matrixRows.value
    : matrixRows.value.filter((row) => row.student.gender === genderFilter.value),
)

// Day Guide Modal
const inspectedDayNumber = ref<number | null>(null)
const inspectedDay = computed(
  () => weekData.value?.days.find((d) => d.dayNumber === inspectedDayNumber.value) || null,
)

// Custom Activity Create & Edit Modals
const showCustomCreateModal = ref(false)
const creatingCustom = ref(false)
const customForm = reactive({
  activityType: 'reflection' as LifeClassActivity['activityType'],
  title: '',
  instructions: '',
  maxScore: 10,
  dueDate: '',
  isRequired: true,
})
const editingActivity = ref<LifeClassActivity | null>(null)

// Detailed Notes & Scores Modal
interface CheckRow {
  student: LifeClassStudent
  status: LifeClassActivityRecordStatus
  answerText: string
  score: number | null
  remarks: string
}
const detailModalOpen = ref(false)
const checkingActivity = ref<LifeClassActivity | null>(null)
const checkRows = ref<CheckRow[]>([])
const checkingLoading = ref(false)
const checkingSaving = ref(false)

function extractError(err: unknown, fallback: string): string {
  return (err as { data?: { statusMessage?: string } })?.data?.statusMessage || fallback
}

async function loadWeek() {
  if (!props.batchId) {
    weekData.value = null
    matrixRows.value = []
    return
  }
  loading.value = true
  try {
    const res = await $fetch<LifeClassWeekChecksPayload>(
      `/api/lifeclass/weeks/${selectedWeek.value}/checks`,
      {
        query: { batchId: props.batchId },
      },
    )
    weekData.value = res
    matrixRows.value = res.students.map((row) => ({
      student: row.student,
      checkedDays: row.days.map((d) => d.checked),
    }))
    dirty.value = false
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Unable to load weekly workbook.') })
  } finally {
    loading.value = false
  }
}

watch(
  () => props.initialWeek,
  (val) => {
    if (val && val >= 1 && val <= 9 && val !== selectedWeek.value) {
      selectedWeek.value = val
    }
  },
)

watch(
  () => props.batchId,
  () => {
    genderFilter.value = 'all'
  },
)

watch(
  () => [props.batchId, selectedWeek.value] as const,
  () => {
    inspectedDayNumber.value = null
    detailModalOpen.value = false
    checkingActivity.value = null
    editingActivity.value = null
    loadWeek()
  },
  { immediate: true },
)

function toggleCell(row: MatrixRow, dayIdx: number) {
  if (!props.canManageActivities) return
  row.checkedDays[dayIdx] = !row.checkedDays[dayIdx]
  dirty.value = true
}

function toggleStudentAll7(row: MatrixRow) {
  if (!props.canManageActivities) return
  const allChecked = row.checkedDays.every(Boolean)
  row.checkedDays = row.checkedDays.map(() => !allChecked)
  dirty.value = true
}

function checkAllStudentsWeek() {
  if (!props.canManageActivities) return
  for (const row of visibleRows.value) {
    row.checkedDays = row.checkedDays.map(() => true)
  }
  dirty.value = true
}

function hasUnsavedChecks(row: MatrixRow): boolean {
  const saved = weekData.value?.students.find((s) => s.student.id === row.student.id)
  return row.checkedDays.some((checked, idx) => checked !== Boolean(saved?.days[idx]?.checked))
}

function rowCheckedCount(row: MatrixRow): number {
  return row.checkedDays.filter(Boolean).length
}

function rowPercent(row: MatrixRow): number {
  if (row.checkedDays.length === 0) return 0
  return Math.round((rowCheckedCount(row) / row.checkedDays.length) * 100)
}

async function saveWeekChecks() {
  if (!props.batchId || !weekData.value || visibleRows.value.length === 0) return
  savingWeek.value = true
  try {
    const daysMeta = weekData.value.days
    // Saving an unchecked day records a score of 0, so students hidden by the gender
    // filter are only saved if someone actually edited them.
    const visibleIds = new Set(visibleRows.value.map((row) => row.student.id))
    const toSave = matrixRows.value.filter(
      (row) => visibleIds.has(row.student.id) || hasUnsavedChecks(row),
    )
    const entries = toSave.map((row) => ({
      studentId: row.student.id,
      days: daysMeta.map((d, idx) => ({
        dayNumber: d.dayNumber,
        checked: Boolean(row.checkedDays[idx]),
      })),
    }))

    const res = await $fetch<{
      ok: boolean
      weekNumber: number
      totalChecked: number
      totalSlots: number
    }>(`/api/lifeclass/weeks/${selectedWeek.value}/checks`, {
      method: 'PUT',
      body: {
        batchId: props.batchId,
        entries,
      },
    })
    dirty.value = false
    await loadWeek()
    emit('refreshOverview')
    emit('notice', {
      type: 'success',
      text: `Saved Week ${res.weekNumber} checks (${res.totalChecked}/${res.totalSlots} daily lessons completed).`,
    })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to save weekly checks.') })
  } finally {
    savingWeek.value = false
  }
}

async function openDetailedDayEditor(day: LifeClassWeekDaySlot) {
  if (!props.batchId) return
  inspectedDayNumber.value = null
  let actId = day.activityId

  if (!actId) {
    if (!props.canManageActivities) {
      emit('notice', {
        type: 'error',
        text: `Day ${day.dayNumber} has not been checked or recorded yet.`,
      })
      return
    }
    try {
      const created = await $fetch<{ ok: boolean; id: number }>('/api/lifeclass/activities', {
        method: 'POST',
        body: {
          batchId: props.batchId,
          fromCurriculumDay: day.dayNumber,
        },
      })
      actId = created.id
      await loadWeek()
    } catch (err) {
      emit('notice', { type: 'error', text: extractError(err, 'Unable to open detailed day editor.') })
      return
    }
  }

  await openActivityDetailById(actId)
}

async function openActivityDetailById(activityId: number) {
  detailModalOpen.value = true
  checkingLoading.value = true
  checkingActivity.value = null
  try {
    const res = await $fetch<{
      activity: LifeClassActivity
      students: LifeClassStudent[]
      records: LifeClassActivityRecord[]
    }>(`/api/lifeclass/activities/${activityId}/records`)
    checkingActivity.value = res.activity

    const recMap = new Map(res.records.map((r) => [r.studentId, r]))
    checkRows.value = res.students.map((st) => {
      const existing = recMap.get(st.id)
      return {
        student: st,
        status: existing?.status || 'pending',
        answerText: existing?.answerText || '',
        score: existing?.score ?? null,
        remarks: existing?.remarks || '',
      }
    })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Unable to load activity records.') })
    detailModalOpen.value = false
  } finally {
    checkingLoading.value = false
  }
}

function closeDetailModal() {
  detailModalOpen.value = false
  checkingActivity.value = null
}

function markAllDetailedChecked() {
  if (!checkingActivity.value) return
  for (const row of checkRows.value) {
    row.status = 'checked'
    if (row.score === null) row.score = checkingActivity.value.maxScore
  }
}

async function saveDetailedChecks() {
  if (!checkingActivity.value || checkRows.value.length === 0) return
  checkingSaving.value = true
  try {
    const entries = checkRows.value.map((row) => ({
      studentId: row.student.id,
      status: row.status,
      answerText: row.answerText,
      score: row.score === null || String(row.score) === '' ? null : Number(row.score),
      remarks: row.remarks,
    }))
    const res = await $fetch<{ ok: boolean; checkedCount: number }>(
      `/api/lifeclass/activities/${checkingActivity.value.id}/records`,
      {
        method: 'PUT',
        body: { entries },
      },
    )
    closeDetailModal()
    await loadWeek()
    emit('refreshOverview')
    emit('notice', {
      type: 'success',
      text: `Detailed scores saved (${res.checkedCount}/${entries.length} checked).`,
    })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to save detailed checks.') })
  } finally {
    checkingSaving.value = false
  }
}

async function createCustomActivity() {
  if (!props.batchId) return
  creatingCustom.value = true
  try {
    await $fetch('/api/lifeclass/activities', {
      method: 'POST',
      body: {
        batchId: props.batchId,
        weekNumber: selectedWeek.value,
        dayNumber: null,
        ...customForm,
      },
    })
    customForm.title = ''
    customForm.instructions = ''
    customForm.dueDate = ''
    showCustomCreateModal.value = false
    await loadWeek()
    emit('refreshOverview')
    emit('notice', { type: 'success', text: `Custom activity added to Week ${selectedWeek.value}.` })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to create custom activity.') })
  } finally {
    creatingCustom.value = false
  }
}

async function saveActivityEdit() {
  if (!editingActivity.value) return
  try {
    await $fetch(`/api/lifeclass/activities/${editingActivity.value.id}`, {
      method: 'PATCH',
      body: {
        weekNumber: editingActivity.value.weekNumber,
        activityType: editingActivity.value.activityType,
        title: editingActivity.value.title,
        instructions: editingActivity.value.instructions,
        maxScore: editingActivity.value.maxScore,
        dueDate: editingActivity.value.dueDate || '',
        isRequired: editingActivity.value.isRequired,
      },
    })
    editingActivity.value = null
    await loadWeek()
    emit('notice', { type: 'success', text: 'Activity updated.' })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to update activity.') })
  }
}

async function deleteActivity(act: LifeClassActivity) {
  const ok = await openConfirm({
    tone: 'danger',
    eyebrow: 'Delete Activity',
    title: `Delete "${act.title}"?`,
    itemLabel: act.title,
    itemMeta: `Week ${act.weekNumber} · Checked ${act.checkedCount ?? 0}/${act.totalStudents ?? 0} students`,
    description:
      'This permanently removes this custom activity and all recorded student answers and scores for it.',
    confirmLabel: 'Yes, Delete Activity',
  })
  if (!ok) return
  try {
    await $fetch(`/api/lifeclass/activities/${act.id}`, { method: 'DELETE' })
    if (checkingActivity.value?.id === act.id) closeDetailModal()
    await loadWeek()
    emit('refreshOverview')
    emit('notice', { type: 'success', text: `Deleted activity "${act.title}".` })
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to delete activity.') })
  }
}

function phaseLabel(phase: 'pre_encounter' | 'encounter' | 'post_encounter'): string {
  if (phase === 'pre_encounter') return 'Pre-Encounter'
  if (phase === 'encounter') return 'Encounter'
  return 'Post-Encounter'
}

function recordStatusClass(status: LifeClassActivityRecordStatus): string {
  if (status === 'checked') return 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
  if (status === 'submitted') return 'border-sky-400/50 bg-sky-500/20 text-sky-300'
  if (status === 'needs_revision') return 'border-amber-400/50 bg-amber-500/20 text-amber-300'
  return 'border-white/15 bg-white/5 text-white/55'
}

const ACTIVITY_TYPE_LABELS: Record<LifeClassActivity['activityType'], string> = {
  book_live_lesson: '63-Day Book',
  bible_reading: 'Study the Word',
  reflection: 'Reflection',
  quiz: 'Review Quiz',
  encounter_prep: 'Encounter Prep',
  baptism_checklist: 'Day 62 Baptism Checklist',
  custom: 'Custom Activity',
}

defineExpose({ loadWeek })
</script>

<template>
  <div class="space-y-6">
    <div
      v-if="!batchId"
      class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
    >
      Select or create a LifeClass batch first to check weekly workbook lessons.
    </div>

    <div v-else class="grid gap-6 lg:grid-cols-[295px_1fr]">
      <!-- LEFT SIDEBAR: Weeks 1–9 -->
      <aside class="space-y-2">
        <p class="px-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
          9-Week Workbook (63 Days)
        </p>

        <button
          v-for="wk in weekData?.weeksSummary || []"
          :key="wk.weekNumber"
          type="button"
          :class="[
            'w-full rounded-[4px] border p-3.5 text-left transition cursor-pointer',
            selectedWeek === wk.weekNumber
              ? 'border-brand bg-[#1a140c]'
              : wk.phase === 'encounter'
                ? 'border-brand/35 bg-[#120f0b] hover:border-brand/60'
                : 'border-white/10 bg-[#111111] hover:border-white/25',
          ]"
          @click="selectedWeek = wk.weekNumber"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-brand">
              Week {{ wk.weekNumber }} · {{ phaseLabel(wk.phase) }}
            </span>
            <span
              :class="[
                'rounded-[3px] px-1.5 py-0.5 font-mono text-[10px] font-extrabold',
                wk.possibleCount > 0 && wk.checkedCount === wk.possibleCount
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : wk.checkedCount > 0
                    ? 'bg-brand/15 text-brand'
                    : 'bg-white/8 text-white/45',
              ]"
            >
              {{ wk.checkedCount }}/{{ wk.possibleCount }}
            </span>
          </div>
          <p class="mt-1 text-xs font-extrabold text-white">{{ wk.weekTitle }}</p>
          <p class="mt-0.5 text-[10px] text-white/45">
            Days {{ wk.startDay }}–{{ wk.endDay }}
            <span v-if="wk.customActivitiesCount > 0">
              · +{{ wk.customActivitiesCount }} custom
            </span>
          </p>
        </button>
      </aside>

      <!-- RIGHT MAIN STAGE: Selected Week 7-Day Matrix -->
      <section class="space-y-5">
        <p v-if="loading && !weekData" class="text-sm text-white/60">
          Loading Week {{ selectedWeek }} workbook...
        </p>

        <template v-else-if="weekData">
          <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
                    {{ batchName }} · Week {{ weekData.week.weekNumber }} (Days
                    {{ weekData.week.startDay }}–{{ weekData.week.endDay }})
                  </span>
                  <span
                    v-if="dirty"
                    class="rounded-[4px] border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-300"
                  >
                    Unsaved Changes
                  </span>
                </div>
                <h2 class="mt-1 text-lg font-extrabold text-white">
                  {{ weekData.week.weekTitle }}
                </h2>
                <p class="mt-1 text-xs text-white/55">
                  Check each student's completed days below and save the entire week in one step.
                  Click any day chip (D{{ weekData.week.startDay }}–D{{ weekData.week.endDay }}) to
                  open its book prompt &amp; detailed score modal.
                </p>
                <p
                  v-if="weekData.week.weekNumber === 9"
                  class="mt-2 text-xs font-semibold text-emerald-300"
                >
                  Week 9 includes Day 62 (Water Baptism Readiness Checklist) — checking Day 62
                  automatically sets the student's Baptism Ready milestone.
                </p>
              </div>

              <div
                v-if="canManageActivities && visibleRows.length > 0"
                class="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  class="rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                  @click="checkAllStudentsWeek"
                >
                  {{
                    genderFilter === 'all'
                      ? 'Check All (7 Days)'
                      : `Check All ${genderFilter} (7 Days)`
                  }}
                </button>
                <button
                  type="button"
                  :disabled="savingWeek"
                  class="rounded-[4px] bg-brand px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                  @click="saveWeekChecks"
                >
                  {{
                    savingWeek
                      ? 'Saving Week...'
                      : `Save Week ${weekData.week.weekNumber} Checks`
                  }}
                </button>
              </div>
            </div>

            <!-- Interactive 7-Day Guide Strip (Opens Modal) -->
            <div class="mt-4 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-4">
              <span class="mr-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/45">
                Day Guide:
              </span>
              <button
                v-for="d in weekData.days"
                :key="d.dayNumber"
                type="button"
                :class="[
                  'rounded-[4px] border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] transition cursor-pointer',
                  d.dayNumber === 62
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300 hover:border-brand'
                    : 'border-white/15 bg-black/40 text-white/75 hover:border-brand hover:text-brand',
                ]"
                @click="inspectedDayNumber = d.dayNumber"
              >
                D{{ d.dayNumber }}{{ d.dayNumber === 62 ? ' · Baptism' : '' }}
              </button>
            </div>

            <p
              v-if="matrixRows.length === 0"
              class="mt-5 rounded-[4px] border border-white/10 bg-black/40 p-6 text-sm text-white/55"
            >
              Enroll students in this batch first to check their weekly workbook lessons.
            </p>

            <!-- Gender Filter -->
            <div v-else class="mt-5 flex flex-wrap items-center gap-3">
              <LifeClassGenderFilter v-model="genderFilter" :students="matrixStudents" />
              <p
                v-if="canManageActivities && genderFilter !== 'all' && visibleRows.length > 0"
                class="text-xs text-white/55"
              >
                Save records the {{ genderFilter }} students, plus any changes you made to others.
              </p>
            </div>

            <p
              v-if="matrixRows.length > 0 && visibleRows.length === 0"
              class="mt-5 rounded-[4px] border border-white/10 bg-black/40 p-6 text-sm text-white/55"
            >
              No {{ genderFilter }} students in this batch. Set a student's gender in the Students
              tab.
            </p>

            <!-- STUDENT × 7-DAY MATRIX TABLE (Zero Jump) -->
            <div v-if="visibleRows.length > 0" class="mt-5 overflow-x-auto rounded-[4px] border border-white/10">
              <table class="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr class="border-b border-white/10 bg-black/40 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/55">
                    <th class="px-4 py-3">Student</th>
                    <th
                      v-for="d in weekData.days"
                      :key="d.dayNumber"
                      class="px-2 py-3 text-center"
                    >
                      <button
                        type="button"
                        :title="`View Day ${d.dayNumber}: ${d.dayTitle}`"
                        class="rounded-[3px] px-1.5 py-0.5 font-extrabold hover:text-brand cursor-pointer"
                        @click="inspectedDayNumber = d.dayNumber"
                      >
                        D{{ d.dayNumber }}
                      </button>
                    </th>
                    <th v-if="canManageActivities" class="px-2 py-3 text-center">Quick</th>
                    <th class="px-4 py-3 text-right">Week Progress</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-white/8">
                  <tr
                    v-for="row in visibleRows"
                    :key="row.student.id"
                    class="hover:bg-white/[0.02]"
                  >
                    <td class="px-4 py-3">
                      <p class="font-extrabold text-white">{{ row.student.fullName }}</p>
                      <p class="font-mono text-[10px] text-white/45">
                        {{ row.student.studentCode }}
                      </p>
                    </td>

                    <td
                      v-for="(d, dayIdx) in weekData.days"
                      :key="d.dayNumber"
                      class="px-1.5 py-3 text-center"
                    >
                      <button
                        v-if="canManageActivities"
                        type="button"
                        :aria-label="`${row.student.fullName} Day ${d.dayNumber}`"
                        :aria-pressed="row.checkedDays[dayIdx]"
                        :title="`Day ${d.dayNumber}: ${d.dayTitle}`"
                        :class="[
                          'inline-flex h-8 w-8 items-center justify-center rounded-[4px] border text-xs font-extrabold transition cursor-pointer',
                          row.checkedDays[dayIdx]
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                            : 'border-white/15 bg-black/40 text-white/35 hover:border-brand hover:text-brand',
                        ]"
                        @click="toggleCell(row, dayIdx)"
                      >
                        {{ row.checkedDays[dayIdx] ? '✓' : '' }}
                      </button>

                      <span
                        v-else
                        :class="[
                          'inline-flex h-7 w-7 items-center justify-center rounded-[4px] border text-[11px] font-extrabold',
                          row.checkedDays[dayIdx]
                            ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                            : 'border-white/12 bg-white/5 text-white/35',
                        ]"
                      >
                        {{ row.checkedDays[dayIdx] ? '✓' : '—' }}
                      </span>
                    </td>

                    <td v-if="canManageActivities" class="px-2 py-3 text-center">
                      <button
                        type="button"
                        class="rounded-[4px] border border-white/15 px-2 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white/75 hover:border-brand hover:text-brand cursor-pointer"
                        @click="toggleStudentAll7(row)"
                      >
                        {{ row.checkedDays.every(Boolean) ? 'Clear' : 'All 7' }}
                      </button>
                    </td>

                    <td class="px-4 py-3 text-right">
                      <span
                        :class="[
                          'inline-block rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-extrabold',
                          rowPercent(row) >= 85
                            ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
                            : rowPercent(row) >= 75
                              ? 'border-brand/45 bg-brand/15 text-brand'
                              : rowCheckedCount(row) > 0
                                ? 'border-red-500/40 bg-red-500/15 text-red-300'
                                : 'border-white/15 bg-white/5 text-white/50',
                        ]"
                      >
                        {{ rowCheckedCount(row) }}/{{ row.checkedDays.length }} ({{ rowPercent(row) }}%)
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- CUSTOM ACTIVITIES FOR THIS WEEK -->
          <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p class="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand">
                  Extra Tasks · Week {{ weekData.week.weekNumber }}
                </p>
                <h3 class="text-sm font-extrabold text-white">
                  Custom Activities ({{ weekData.customActivities.length }})
                </h3>
              </div>

              <button
                v-if="canManageActivities"
                type="button"
                class="rounded-[4px] border border-brand/50 bg-brand/15 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.11em] text-brand hover:bg-brand hover:text-ink cursor-pointer"
                @click="showCustomCreateModal = true"
              >
                + Add Custom Activity
              </button>
            </div>

            <p
              v-if="weekData.customActivities.length === 0"
              class="mt-3 text-xs text-white/50"
            >
              No extra custom activities added for Week {{ weekData.week.weekNumber }} yet. Use the
              7-day grid above for standard 63-Day LifeClass workbook lessons.
            </p>

            <div v-else class="mt-4 grid gap-3 md:grid-cols-2">
              <article
                v-for="act in weekData.customActivities"
                :key="act.id"
                class="flex flex-col justify-between gap-3 rounded-[4px] border border-white/10 bg-black/40 p-4"
              >
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="rounded-[4px] border border-white/15 bg-white/8 px-2 py-0.5 text-[10px] font-bold uppercase text-white/75">
                      {{ ACTIVITY_TYPE_LABELS[act.activityType] }}
                    </span>
                    <span class="text-[10px] font-bold text-white/50">
                      Checked {{ act.checkedCount ?? 0 }}/{{ act.totalStudents ?? 0 }}
                    </span>
                  </div>
                  <h4 class="mt-1.5 text-sm font-extrabold text-white">{{ act.title }}</h4>
                  <p class="mt-1 line-clamp-2 text-xs text-white/65">{{ act.instructions }}</p>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    class="rounded-[4px] bg-brand px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-ink hover:bg-brand-hover cursor-pointer"
                    @click="openActivityDetailById(act.id)"
                  >
                    {{ canManageActivities ? 'Check Answers' : 'View Scores' }}
                  </button>
                  <AdminActionMenu
                    :items="activityMenuItems"
                    :label="`More actions for ${act.title}`"
                    size="sm"
                    @select="handleActivityAction($event, act)"
                  />
                </div>
              </article>
            </div>
          </div>
        </template>
      </section>
    </div>

    <!-- DAY GUIDE MODAL -->
    <AdminModal
      :open="Boolean(inspectedDay)"
      :eyebrow="inspectedDay ? `Week ${inspectedDay.weekNumber} · 63-Day LifeClass Book` : ''"
      :title="inspectedDay?.dayTitle || ''"
      size="lg"
      @close="inspectedDayNumber = null"
    >
      <template #badges>
        <span
          v-if="inspectedDay"
          class="rounded-[4px] bg-brand px-2 py-0.5 text-[10px] font-extrabold uppercase text-ink"
        >
          Day {{ inspectedDay.dayNumber }}
        </span>
        <span
          v-if="inspectedDay?.dayNumber === 62"
          class="rounded-[4px] border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-300"
        >
          Water Baptism Checklist
        </span>
      </template>

      <div v-if="inspectedDay" class="space-y-4">
        <div class="rounded-[4px] border border-brand/40 bg-[#15120d] p-4">
          <p class="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand">
            Live the Lesson (Workbook Activity)
          </p>
          <p class="mt-1.5 text-sm leading-relaxed text-white/85">
            {{ inspectedDay.liveTheLesson }}
          </p>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
            <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">
              Remember the Lesson
            </p>
            <p class="mt-1.5 text-xs italic leading-relaxed text-white/80">
              "{{ inspectedDay.rememberLesson }}"
            </p>
          </div>
          <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
            <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/50">
              Study the Word
            </p>
            <p class="mt-1.5 text-xs font-semibold leading-relaxed text-white/80">
              {{ inspectedDay.bibleReadings }}
            </p>
          </div>
        </div>
      </div>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="inspectedDayNumber = null"
        >
          Close
        </button>
        <button
          v-if="inspectedDay"
          type="button"
          class="rounded-[4px] bg-brand px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
          @click="openDetailedDayEditor(inspectedDay)"
        >
          {{ canManageActivities ? 'Detailed Notes & Scores →' : 'View Answers & Scores →' }}
        </button>
      </template>
    </AdminModal>

    <!-- DETAILED NOTES & SCORES MODAL -->
    <AdminModal
      :open="detailModalOpen"
      :eyebrow="
        checkingActivity
          ? `Week ${checkingActivity.weekNumber}${checkingActivity.dayNumber ? ` · Day ${checkingActivity.dayNumber}` : ''}`
          : 'Detailed Checking'
      "
      :title="checkingActivity ? `${checkingActivity.title} — Detailed Notes & Scores` : 'Loading...'"
      :subtitle="checkingActivity ? `Max Score: ${checkingActivity.maxScore} points` : ''"
      size="xl"
      @close="closeDetailModal"
    >
      <p v-if="checkingLoading" class="py-8 text-center text-xs text-white/60">
        Loading detailed student answers &amp; scores...
      </p>
      <div v-else-if="checkingActivity" class="space-y-3">
        <div
          v-for="row in checkRows"
          :key="row.student.id"
          class="grid gap-3 rounded-[4px] border border-white/10 bg-black/40 p-3.5 lg:grid-cols-[170px_135px_1fr_80px_170px]"
        >
          <div>
            <p class="text-xs font-extrabold text-white">{{ row.student.fullName }}</p>
            <p class="font-mono text-[10px] text-white/45">{{ row.student.studentCode }}</p>
          </div>

          <template v-if="canManageActivities">
            <select
              v-model="row.status"
              class="rounded-[4px] border border-white/15 bg-[#090909] px-2.5 py-1.5 text-xs font-bold text-white"
            >
              <option value="pending">Pending</option>
              <option value="submitted">Submitted</option>
              <option value="checked">Checked ✓</option>
              <option value="needs_revision">Needs Revision</option>
            </select>
            <input
              v-model="row.answerText"
              type="text"
              placeholder="Student book answer / summary..."
              class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white"
            />
            <input
              v-model.number="row.score"
              type="number"
              min="0"
              :max="checkingActivity.maxScore"
              placeholder="Score"
              class="rounded-[4px] border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              v-model="row.remarks"
              type="text"
              placeholder="Remarks..."
              class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white"
            />
          </template>

          <template v-else>
            <div>
              <span
                :class="[
                  'inline-block rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase',
                  recordStatusClass(row.status),
                ]"
              >
                {{ row.status.replace('_', ' ') }}
              </span>
            </div>
            <p class="text-xs text-white/75">
              {{ row.answerText || 'No recorded notes yet.' }}
            </p>
            <p class="text-xs font-bold text-brand">
              {{ row.score !== null ? `${row.score}/${checkingActivity.maxScore}` : '—' }}
            </p>
            <p class="text-xs text-white/55">{{ row.remarks || '—' }}</p>
          </template>
        </div>
      </div>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="closeDetailModal"
        >
          Close
        </button>
        <button
          v-if="canManageActivities && checkingActivity && checkRows.length > 0"
          type="button"
          class="rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-extrabold uppercase tracking-[0.1em] text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
          @click="markAllDetailedChecked"
        >
          Mark All Checked
        </button>
        <button
          v-if="canManageActivities && checkingActivity && checkRows.length > 0"
          type="button"
          :disabled="checkingSaving"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
          @click="saveDetailedChecks"
        >
          {{ checkingSaving ? 'Saving...' : 'Save Detailed Scores' }}
        </button>
      </template>
    </AdminModal>

    <!-- ADD CUSTOM ACTIVITY MODAL -->
    <AdminModal
      :open="showCustomCreateModal && canManageActivities"
      :eyebrow="`Extra Task · Week ${selectedWeek}`"
      :title="`Add Custom Activity to Week ${selectedWeek}`"
      size="lg"
      @close="showCustomCreateModal = false"
    >
      <form id="add-custom-act-form" class="space-y-4" @submit.prevent="createCustomActivity">
        <div class="grid gap-3 sm:grid-cols-3">
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/60">
              Activity Type
            </label>
            <select
              v-model="customForm.activityType"
              class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2 text-xs text-white"
            >
              <option value="reflection">Reflection</option>
              <option value="quiz">Review Quiz</option>
              <option value="encounter_prep">Encounter Prep</option>
              <option value="bible_reading">Study the Word</option>
              <option value="custom">Custom Activity</option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/60">
              Max Score
            </label>
            <input
              v-model.number="customForm.maxScore"
              type="number"
              min="1"
              max="100"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/60">
              Due Date (Optional)
            </label>
            <input
              v-model="customForm.dueDate"
              type="date"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div>
          <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/60">
            Activity Title *
          </label>
          <input
            v-model="customForm.title"
            type="text"
            placeholder="e.g. Week 1 Memory Verse Quiz"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
        </div>

        <div>
          <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/60">
            Instructions / Questions *
          </label>
          <textarea
            v-model="customForm.instructions"
            rows="3"
            placeholder="Enter activity instructions or questions for students..."
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
          />
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="showCustomCreateModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="add-custom-act-form"
          :disabled="creatingCustom"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          {{ creatingCustom ? 'Saving...' : `Add to Week ${selectedWeek} →` }}
        </button>
      </template>
    </AdminModal>

    <!-- EDIT CUSTOM ACTIVITY MODAL -->
    <AdminModal
      :open="Boolean(editingActivity && canManageActivities)"
      eyebrow="Edit Custom Activity"
      :title="editingActivity?.title || 'Edit Activity'"
      size="lg"
      @close="editingActivity = null"
    >
      <form
        v-if="editingActivity"
        id="edit-custom-act-form"
        class="space-y-4"
        @submit.prevent="saveActivityEdit"
      >
        <div>
          <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/60">
            Title *
          </label>
          <input
            v-model="editingActivity.title"
            type="text"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label class="mb-1 block text-[10px] font-extrabold uppercase text-white/60">
            Instructions *
          </label>
          <textarea
            v-model="editingActivity.instructions"
            rows="3"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
          />
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="editingActivity = null"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="edit-custom-act-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Save Changes
        </button>
      </template>
    </AdminModal>
  </div>
</template>
