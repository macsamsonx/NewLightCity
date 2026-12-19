<script setup lang="ts">
import type {
  LifeClassActivity,
  LifeClassActivityRecord,
  LifeClassActivityRecordStatus,
  LifeClassStudent,
  LifeClassStudentGender,
  LifeClassWeekChecksPayload,
  LifeClassWeekDayCheck,
  LifeClassWeekDaySlot,
  LifeClassWorkbookPart,
} from '../../../shared/types/admin'
import AdminModal from '../admin/AdminModal.vue'
import AdminActionMenu, { type AdminActionMenuItem } from '../admin/AdminActionMenu.vue'
import LifeClassGenderFilter from './LifeClassGenderFilter.vue'
import LifeClassSaveBar from './LifeClassSaveBar.vue'
import LifeClassStrip from './LifeClassStrip.vue'
import LifeClassWorkbookCard from './LifeClassWorkbookCard.vue'
import LifeClassWorkbookRow from './LifeClassWorkbookRow.vue'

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
  'update:dirty': [dirty: boolean]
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
const loadError = ref('')
const savingWeek = ref(false)
const saveError = ref('')
const justSaved = ref(false)

interface MatrixRow {
  student: LifeClassStudent
  checks: LifeclassWorkbookChecks
  uncountedParts: LifeClassWorkbookPart[]
}
const matrixRows = ref<MatrixRow[]>([])

const genderFilter = ref<'all' | LifeClassStudentGender>('all')
const searchQuery = ref('')
const matrixStudents = computed(() => matrixRows.value.map((row) => row.student))

// The gender filter decides who Check All and Save apply to. Search only narrows what is shown.
const genderRows = computed(() =>
  genderFilter.value === 'all'
    ? matrixRows.value
    : matrixRows.value.filter((row) => row.student.gender === genderFilter.value),
)
const shownRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return genderRows.value
  return genderRows.value.filter(
    ({ student }) =>
      student.fullName.toLowerCase().includes(q) || student.studentCode.toLowerCase().includes(q),
  )
})

const toolsEl = ref<HTMLElement | null>(null)
const listEl = ref<HTMLElement | null>(null)
watch([searchQuery, genderFilter], () => showLifeclassListStart(listEl.value, [toolsEl.value]), {
  flush: 'post',
})

type SavedChecks = Record<LifeClassWorkbookPart, LifeClassWeekDayCheck[]>
const savedByStudent = computed(
  () =>
    new Map<number, SavedChecks>(
      weekData.value?.students.map((row) => [
        row.student.id,
        { devotion: row.days, bible: row.bible, prayer: row.prayer },
      ]) || [],
    ),
)

function hasUnsavedChecks(row: MatrixRow): boolean {
  const saved = savedByStudent.value.get(row.student.id)
  return LIFECLASS_WORKBOOK_PARTS.some(({ id }) =>
    row.checks[id].some((checked, idx) => checked !== Boolean(saved?.[id][idx]?.checked)),
  )
}

const dirty = computed(
  () => props.canManageActivities && matrixRows.value.some((row) => hasUnsavedChecks(row)),
)
const hasUnrecorded = computed(() =>
  genderRows.value.some((row) => {
    const saved = savedByStudent.value.get(row.student.id)
    return LIFECLASS_WORKBOOK_PARTS.some(
      ({ id }) =>
        lifeclassPartCounts(row.checks, row.uncountedParts, id) &&
        saved?.[id].some((day) => day.status === 'pending' && day.score === null),
    )
  }),
)
const canSave = computed(
  () => genderRows.value.length > 0 && (dirty.value || hasUnrecorded.value),
)
const hasAnyChecked = computed(() =>
  genderRows.value.some((row) =>
    LIFECLASS_WORKBOOK_PARTS.some(({ id }) => row.checks[id].some(Boolean)),
  ),
)
const hasUncounted = computed(() =>
  shownRows.value.some((row) =>
    row.uncountedParts.some((part) => !row.checks[part].some(Boolean)),
  ),
)

watch(dirty, (value) => {
  emit('update:dirty', value)
  if (value) justSaved.value = false
})

const weekItems = computed(() =>
  (weekData.value?.weeksSummary || []).map((wk) => {
    const base = { id: wk.weekNumber, label: `Week ${wk.weekNumber}` }
    if (wk.checkedCount === 0) {
      return { ...base, detail: `Days ${wk.startDay}–${wk.endDay}`, detailClass: 'text-white/65' }
    }
    if (wk.checkedCount === wk.possibleCount) {
      return { ...base, detail: 'All done', detailClass: 'text-emerald-300' }
    }
    const percent = Math.round((wk.checkedCount / wk.possibleCount) * 100)
    return { ...base, detail: `${percent}% done`, detailClass: 'text-brand' }
  }),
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

/**
 * Load the selected week. With keepEdits, the list refreshes in place: unsaved checks stay
 * as they are and the page keeps its scroll position.
 */
async function loadWeek(keepEdits = false) {
  const batchId = props.batchId
  const week = selectedWeek.value
  loadError.value = ''
  if (!batchId) {
    weekData.value = null
    matrixRows.value = []
    return
  }
  if (!keepEdits) matrixRows.value = []
  try {
    const res = await $fetch<LifeClassWeekChecksPayload>(`/api/lifeclass/weeks/${week}/checks`, {
      query: { batchId },
    })
    if (props.batchId !== batchId || selectedWeek.value !== week) return
    const edited = new Map(
      keepEdits
        ? matrixRows.value.filter(hasUnsavedChecks).map((row) => [row.student.id, row.checks])
        : [],
    )
    const previous = savedByStudent.value
    matrixRows.value = res.students.map((row) => {
      const edits = edited.get(row.student.id)
      const before = previous.get(row.student.id)
      const mergeEdits = (part: LifeClassWorkbookPart, days: LifeClassWeekDayCheck[]) =>
        days.map((d, idx) => {
          const edit = edits?.[part][idx]
          return edit !== undefined && edit !== Boolean(before?.[part][idx]?.checked)
            ? edit
            : d.checked
        })
      return {
        student: row.student,
        checks: {
          devotion: mergeEdits('devotion', row.days),
          bible: mergeEdits('bible', row.bible),
          prayer: mergeEdits('prayer', row.prayer),
        },
        uncountedParts: row.uncountedParts,
      }
    })
    weekData.value = res
  } catch (err) {
    if (props.batchId !== batchId || selectedWeek.value !== week) return
    const text = extractError(err, 'Unable to load this week. Check your connection.')
    if (keepEdits) emit('notice', { type: 'error', text })
    else loadError.value = text
  }
}

const weekReady = computed(
  () => !loadError.value && weekData.value?.week.weekNumber === selectedWeek.value,
)

async function selectWeek(week: number) {
  if (week === selectedWeek.value || savingWeek.value) return
  if (dirty.value) {
    const ok = await openConfirm({
      tone: 'warning',
      eyebrow: 'Unsaved Workbook Checks',
      title: `Switch to Week ${week} without saving?`,
      description: `The boxes you changed in Week ${selectedWeek.value} will be lost.`,
      confirmLabel: 'Switch Without Saving',
      cancelLabel: 'Keep Editing',
    })
    if (!ok) return
  }
  selectedWeek.value = week
}

watch(
  () => props.batchId,
  () => {
    genderFilter.value = 'all'
    searchQuery.value = ''
    weekData.value = null
    selectedWeek.value = props.initialWeek || 1
  },
)

watch(
  () => [props.batchId, selectedWeek.value] as const,
  () => {
    inspectedDayNumber.value = null
    detailModalOpen.value = false
    checkingActivity.value = null
    editingActivity.value = null
    justSaved.value = false
    saveError.value = ''
    loadWeek()
  },
  { immediate: true },
)

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value) event.preventDefault()
}

onMounted(() => window.addEventListener('beforeunload', warnBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload))

function toggleBox(row: MatrixRow, part: LifeClassWorkbookPart, dayIdx: number) {
  if (!props.canManageActivities || savingWeek.value) return
  row.checks[part][dayIdx] = !row.checks[part][dayIdx]
}

function togglePart(row: MatrixRow, part: LifeClassWorkbookPart) {
  if (!props.canManageActivities || savingWeek.value) return
  const next = !row.checks[part].every(Boolean)
  row.checks[part] = row.checks[part].map(() => next)
}

function setAll(row: MatrixRow, checked: boolean) {
  for (const { id } of LIFECLASS_WORKBOOK_PARTS) {
    row.checks[id] = row.checks[id].map(() => checked)
  }
}

function toggleStudent(row: MatrixRow) {
  if (!props.canManageActivities || savingWeek.value) return
  setAll(row, !lifeclassAllTicked(row.checks))
}

function checkAllStudentsWeek() {
  if (!props.canManageActivities || savingWeek.value) return
  for (const row of genderRows.value) setAll(row, true)
}

async function saveWeekChecks() {
  const batchId = props.batchId
  const week = weekData.value
  if (!batchId || !week || !weekReady.value || !canSave.value || savingWeek.value) return

  // Saving an unchecked box records a score of 0, so students hidden by the gender
  // filter are only saved if someone actually edited them.
  const scopeIds = new Set(genderRows.value.map((row) => row.student.id))
  const toSave = matrixRows.value.filter(
    (row) => scopeIds.has(row.student.id) || hasUnsavedChecks(row),
  )

  // Easy to press by accident on a week nobody has started.
  if (!dirty.value && !hasAnyChecked.value) {
    const ok = await openConfirm({
      tone: 'warning',
      eyebrow: `Week ${week.week.weekNumber}`,
      title: 'Save with nothing checked?',
      description: `This records a score of 0 for every empty box for ${toSave.length} ${toSave.length === 1 ? 'student' : 'students'}.`,
      confirmLabel: 'Save As 0',
      cancelLabel: 'Go Back',
    })
    if (!ok) return
  }

  savingWeek.value = true
  saveError.value = ''
  try {
    await $fetch(`/api/lifeclass/weeks/${week.week.weekNumber}/checks`, {
      method: 'PUT',
      body: {
        batchId,
        entries: toSave.map((row) => ({
          studentId: row.student.id,
          days: week.days.map((d, idx) => ({
            dayNumber: d.dayNumber,
            checked: Boolean(row.checks.devotion[idx]),
            // Left out when this week predates the part, so the student's grade doesn't drop.
            ...(lifeclassPartCounts(row.checks, row.uncountedParts, 'bible')
              ? { bible: Boolean(row.checks.bible[idx]) }
              : {}),
            ...(lifeclassPartCounts(row.checks, row.uncountedParts, 'prayer')
              ? { prayer: Boolean(row.checks.prayer[idx]) }
              : {}),
          })),
        })),
      },
    })
    await loadWeek(true)
    justSaved.value = true
    emit('refreshOverview')
  } catch (err) {
    saveError.value = extractError(err, 'Not saved. Check your connection and try again.')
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
      await loadWeek(true)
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
    await loadWeek(true)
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
    await loadWeek(true)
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
    await loadWeek(true)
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
    await loadWeek(true)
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
  book_bible_reading: 'Bible Reading',
  book_prayer: 'Prayer',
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
  <div>
    <div
      v-if="!batchId"
      class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
    >
      Select or create a LifeClass batch first to check weekly workbook lessons.
    </div>

    <template v-else>
      <LifeClassStrip
        v-if="weekItems.length > 0"
        :items="weekItems"
        :selected-id="selectedWeek"
        label="Choose a week"
        :disabled="savingWeek"
        @select="selectWeek"
      />

      <p
        v-if="loadError"
        role="alert"
        class="mt-5 rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/75"
      >
        {{ loadError }}
        <button
          type="button"
          class="font-extrabold text-brand underline cursor-pointer"
          @click="loadWeek()"
        >
          Try again
        </button>
      </p>
      <p v-else-if="!weekReady" class="mt-5 text-sm text-white/60">
        Loading Week {{ selectedWeek }}...
      </p>

      <template v-else-if="weekData">
        <!-- Week heading -->
        <div class="mt-3">
          <h2 class="text-balance text-xl font-extrabold tracking-tight text-white">
            {{ weekData.week.weekTitle }}
          </h2>
          <p class="mt-1 text-xs text-white/60">
            Week {{ weekData.week.weekNumber }} · Days {{ weekData.week.startDay }}–{{
              weekData.week.endDay
            }}
            · {{ phaseLabel(weekData.week.phase) }}
          </p>
          <p
            v-if="weekData.week.weekNumber === 9"
            class="mt-2 text-xs font-semibold text-emerald-300"
          >
            Day 62 is the Water Baptism checklist. Checking its Devotion box also marks the student
            Baptism Ready.
          </p>
        </div>

        <details class="group mt-3 rounded-[5px] border border-white/10 bg-[#111111]">
          <summary
            class="flex min-h-11 items-center justify-between gap-3 px-3 text-xs font-extrabold text-white/75 hover:text-white cursor-pointer"
          >
            Day lessons, Bible chapters &amp; detailed scores
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4 w-4 shrink-0 group-open:rotate-180"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <ul class="grid gap-x-3 border-t border-white/10 p-1.5 md:grid-cols-2">
            <li v-for="d in weekData.days" :key="d.dayNumber">
              <button
                type="button"
                class="flex min-h-11 w-full items-center gap-3 rounded-[4px] px-2 text-left text-sm font-bold text-white/85 hover:bg-white/8 cursor-pointer"
                @click="inspectedDayNumber = d.dayNumber"
              >
                <span class="w-14 shrink-0 text-xs font-extrabold text-brand tabular-nums">
                  Day {{ d.dayNumber }}
                </span>
                {{ d.dayTitle }}
              </button>
            </li>
          </ul>
        </details>

        <p
          v-if="matrixRows.length === 0"
          class="mt-5 rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/60"
        >
          Enroll students in this batch first to check their weekly workbook lessons.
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
            <LifeClassGenderFilter v-model="genderFilter" :students="matrixStudents" />
            <button
              v-if="canManageActivities && genderRows.length > 0 && !searchQuery.trim()"
              type="button"
              :disabled="savingWeek"
              class="h-11 rounded-[4px] border border-white/15 px-3 text-xs font-extrabold text-white/75 hover:text-white cursor-pointer sm:ml-auto"
              @click="checkAllStudentsWeek"
            >
              Check all{{ genderFilter === 'all' ? '' : ` ${genderFilter}` }} students
            </button>
          </div>

          <p v-if="canManageActivities" class="mt-2 text-xs text-white/60">
            Tap each box the student finished. Boxes left empty are saved as 0.
            <template v-if="genderFilter !== 'all'">
              Save records the {{ genderFilter }} students, plus any changes you made to others.
            </template>
          </p>
          <p v-if="hasUncounted" class="mt-1 text-xs font-semibold text-amber-300">
            This week was saved before Bible and Prayer were added. Rows with dashed boxes don't
            count in the grade{{ canManageActivities ? ' until you tick one' : '' }}.
          </p>

          <div v-if="shownRows.length > 0" ref="listEl" class="lc-list">
            <!-- Phones: one card per student -->
            <ul class="mt-3 grid gap-1.5 md:hidden">
              <LifeClassWorkbookCard
                v-for="row in shownRows"
                :key="row.student.id"
                :student="row.student"
                :days="weekData.days"
                :checks="row.checks"
                :uncounted-parts="row.uncountedParts"
                :read-only="!canManageActivities"
                :disabled="savingWeek"
                @toggle-day="(part, dayIdx) => toggleBox(row, part, dayIdx)"
                @toggle-part="togglePart(row, $event)"
                @toggle-all="toggleStudent(row)"
              />
            </ul>

            <!-- Tablets & desktop: three rows per student -->
            <div class="mt-3 hidden rounded-[6px] border border-white/10 bg-[#111111] md:block">
              <table class="w-full border-collapse text-left text-sm">
                <thead>
                  <tr class="text-xs font-bold text-white/65">
                    <th scope="col" class="py-2 pl-4 pr-2">Student</th>
                    <th scope="col" class="w-20"><span class="sr-only">Part</span></th>
                    <th
                      v-for="d in weekData.days"
                      :key="d.dayNumber"
                      scope="col"
                      class="w-[8.5%] py-2 text-center"
                    >
                      <button
                        type="button"
                        :title="`Day ${d.dayNumber}: ${d.dayTitle}`"
                        :aria-label="`Day ${d.dayNumber} lesson`"
                        class="h-9 w-11 rounded-[3px] font-extrabold tabular-nums hover:text-brand cursor-pointer"
                        @click="inspectedDayNumber = d.dayNumber"
                      >
                        D{{ d.dayNumber }}
                      </button>
                    </th>
                    <th scope="col" class="w-20 py-2 pl-2 pr-4 text-right">Done</th>
                  </tr>
                </thead>
                <LifeClassWorkbookRow
                  v-for="row in shownRows"
                  :key="row.student.id"
                  :student="row.student"
                  :days="weekData.days"
                  :checks="row.checks"
                  :uncounted-parts="row.uncountedParts"
                  :read-only="!canManageActivities"
                  :disabled="savingWeek"
                  @toggle-day="(part, dayIdx) => toggleBox(row, part, dayIdx)"
                  @toggle-part="togglePart(row, $event)"
                  @toggle-all="toggleStudent(row)"
                />
              </table>
            </div>
          </div>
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
              No {{ genderFilter }} students in this batch. Set a student's gender in the Students
              tab.
            </template>
          </p>

          <LifeClassSaveBar
            v-if="canManageActivities"
            button-only
            :read-only="false"
            :saving="savingWeek"
            :can-save="canSave"
            :dirty="dirty"
            :just-saved="justSaved"
            :has-unrecorded="hasUnrecorded"
            :error="saveError"
            :save-noun="`Week ${selectedWeek}`"
            @save="saveWeekChecks"
          />
        </template>

        <!-- Extra tasks for this week -->
        <section class="mt-8">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h3 class="text-base font-extrabold text-white">
              Extra tasks for Week {{ weekData.week.weekNumber }}
            </h3>
            <button
              v-if="canManageActivities"
              type="button"
              class="h-11 rounded-[4px] border border-white/15 px-3 text-xs font-extrabold text-white/75 hover:text-white cursor-pointer"
              @click="showCustomCreateModal = true"
            >
              + Add task
            </button>
          </div>

          <p v-if="weekData.customActivities.length === 0" class="mt-1 text-xs text-white/60">
            {{
              canManageActivities
                ? 'None yet. Use this for quizzes or work outside the 63-Day book.'
                : 'None this week.'
            }}
          </p>

          <div v-else class="mt-3 grid gap-3 md:grid-cols-2">
            <article
              v-for="act in weekData.customActivities"
              :key="act.id"
              class="flex flex-col justify-between gap-3 rounded-[6px] border border-white/10 bg-[#111111] p-4"
            >
              <div>
                <p class="text-xs text-white/60">
                  {{ ACTIVITY_TYPE_LABELS[act.activityType] }} · {{ act.checkedCount ?? 0 }} of
                  {{ act.totalStudents ?? 0 }} checked
                </p>
                <h4 class="mt-1 text-sm font-extrabold text-white">{{ act.title }}</h4>
                <p class="mt-1 line-clamp-2 text-xs text-white/65">{{ act.instructions }}</p>
              </div>
              <div class="flex items-center justify-between gap-2">
                <button
                  type="button"
                  class="h-11 rounded-[4px] border border-brand/50 bg-brand/15 px-4 text-xs font-extrabold text-brand hover:bg-brand hover:text-ink cursor-pointer"
                  @click="openActivityDetailById(act.id)"
                >
                  {{ canManageActivities ? 'Check answers' : 'View scores' }}
                </button>
                <AdminActionMenu
                  :items="activityMenuItems"
                  :label="`More actions for ${act.title}`"
                  size="md"
                  @select="handleActivityAction($event, act)"
                />
              </div>
            </article>
          </div>
        </section>
      </template>
    </template>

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
          class="rounded-[4px] bg-brand px-2 py-0.5 text-[11px] font-extrabold uppercase text-ink"
        >
          Day {{ inspectedDay.dayNumber }}
        </span>
        <span
          v-if="inspectedDay?.dayNumber === 62"
          class="rounded-[4px] border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold uppercase text-emerald-300"
        >
          Water Baptism Checklist
        </span>
      </template>

      <div v-if="inspectedDay" class="space-y-4">
        <div class="rounded-[4px] border border-brand/40 bg-[#15120d] p-4">
          <p class="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand">
            Live the Lesson (Workbook Activity)
          </p>
          <p class="mt-1.5 text-sm leading-relaxed text-white/85">
            {{ inspectedDay.liveTheLesson }}
          </p>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
            <p class="text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/50">
              Remember the Lesson
            </p>
            <p class="mt-1.5 text-xs italic leading-relaxed text-white/80">
              "{{ inspectedDay.rememberLesson }}"
            </p>
          </div>
          <div class="rounded-[4px] border border-white/10 bg-black/40 p-4">
            <p class="text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/50">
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
          class="rounded-[4px] border border-white/15 px-4 py-2 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
          @click="inspectedDayNumber = null"
        >
          Close
        </button>
        <button
          v-if="inspectedDay"
          type="button"
          class="rounded-[4px] bg-brand px-4 py-2 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
          @click="openDetailedDayEditor(inspectedDay)"
        >
          {{ canManageActivities ? 'Notes & Scores' : 'View Scores' }}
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
          class="hidden gap-3 px-3.5 text-xs font-bold text-white/60 lg:grid lg:grid-cols-[170px_135px_1fr_80px_170px]"
          aria-hidden="true"
        >
          <span>Student</span>
          <span>Status</span>
          <span>Answer</span>
          <span>Score</span>
          <span>Remarks</span>
        </div>
        <div
          v-for="row in checkRows"
          :key="row.student.id"
          class="grid gap-3 rounded-[4px] border border-white/10 bg-black/40 p-3.5 lg:grid-cols-[170px_135px_1fr_80px_170px]"
        >
          <div>
            <p class="text-xs font-extrabold text-white">{{ row.student.fullName }}</p>
            <p class="font-mono text-[11px] text-white/45">{{ row.student.studentCode }}</p>
          </div>

          <template v-if="canManageActivities">
            <label class="block">
              <span class="mb-1 block text-xs font-bold text-white/60 lg:sr-only">Status</span>
              <select
                v-model="row.status"
                class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-2.5 py-1.5 text-xs font-bold text-white"
              >
                <option value="pending">Pending</option>
                <option value="submitted">Submitted</option>
                <option value="checked">Checked ✓</option>
                <option value="needs_revision">Needs Revision</option>
              </select>
            </label>
            <label class="block">
              <span class="mb-1 block text-xs font-bold text-white/60 lg:sr-only">Answer</span>
              <input
                v-model="row.answerText"
                type="text"
                placeholder="Student book answer / summary..."
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white"
              />
            </label>
            <label class="block">
              <span class="mb-1 block text-xs font-bold text-white/60 lg:sr-only">
                Score (out of {{ checkingActivity.maxScore }})
              </span>
              <input
                v-model.number="row.score"
                type="number"
                inputmode="numeric"
                min="0"
                :max="checkingActivity.maxScore"
                placeholder="–"
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-white"
              />
            </label>
            <label class="block">
              <span class="mb-1 block text-xs font-bold text-white/60 lg:sr-only">Remarks</span>
              <input
                v-model="row.remarks"
                type="text"
                placeholder="Remarks..."
                class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-1.5 text-xs text-white"
              />
            </label>
          </template>

          <template v-else>
            <div>
              <span
                :class="[
                  'inline-block rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold uppercase',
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
          class="rounded-[4px] border border-white/15 px-4 py-2 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
          @click="closeDetailModal"
        >
          Close
        </button>
        <button
          v-if="canManageActivities && checkingActivity && checkRows.length > 0"
          type="button"
          class="rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-sm font-extrabold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
          @click="markAllDetailedChecked"
        >
          Check All {{ checkRows.length }}
        </button>
        <button
          v-if="canManageActivities && checkingActivity && checkRows.length > 0"
          type="button"
          :disabled="checkingSaving"
          class="rounded-[4px] bg-brand px-5 py-2 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
          @click="saveDetailedChecks"
        >
          {{ checkingSaving ? 'Saving...' : 'Save Scores' }}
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
          <label class="block">
            <span :class="lifeclassLabelClass">Activity Type</span>
            <select
              v-model="customForm.activityType"
              :class="lifeclassFieldClass"
            >
              <option value="reflection">Reflection</option>
              <option value="quiz">Review Quiz</option>
              <option value="encounter_prep">Encounter Prep</option>
              <option value="bible_reading">Study the Word</option>
              <option value="custom">Custom Activity</option>
            </select>
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Max Score</span>
            <input
              v-model.number="customForm.maxScore"
              type="number"
              min="1"
              max="100"
              :class="lifeclassFieldClass"
            />
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Due Date</span>
            <input
              v-model="customForm.dueDate"
              type="date"
              :class="lifeclassFieldClass"
            />
          </label>
        </div>

        <label class="block">
          <span :class="lifeclassLabelClass">Activity Title (required)</span>
          <input
            v-model="customForm.title"
            type="text"
            placeholder="e.g. Week 1 Memory Verse Quiz"
            required
            :class="lifeclassFieldClass"
          />
        </label>

        <label class="block">
          <span :class="lifeclassLabelClass">Instructions / Questions (required)</span>
          <textarea
            v-model="customForm.instructions"
            rows="3"
            placeholder="Enter activity instructions or questions for students..."
            required
            :class="lifeclassFieldClass"
          />
        </label>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
          @click="showCustomCreateModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="add-custom-act-form"
          :disabled="creatingCustom"
          class="rounded-[4px] bg-brand px-5 py-2 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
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
        <label class="block">
          <span :class="lifeclassLabelClass">Title (required)</span>
          <input
            v-model="editingActivity.title"
            type="text"
            required
            :class="lifeclassFieldClass"
          />
        </label>
        <label class="block">
          <span :class="lifeclassLabelClass">Instructions (required)</span>
          <textarea
            v-model="editingActivity.instructions"
            rows="3"
            required
            :class="lifeclassFieldClass"
          />
        </label>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
          @click="editingActivity = null"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="edit-custom-act-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
        >
          Save Changes
        </button>
      </template>
    </AdminModal>
  </div>
</template>
