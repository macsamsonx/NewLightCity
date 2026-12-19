<script setup lang="ts">
import type {
  LifeClassBatch,
  LifeClassBatchSession,
  LifeClassBatchStatus,
} from '../../../shared/types/admin'
import AdminModal from '../admin/AdminModal.vue'
import AdminActionMenu, { type AdminActionMenuItem } from '../admin/AdminActionMenu.vue'
import LifeClassDatesEditor from './LifeClassDatesEditor.vue'

interface CoordinatorOption {
  id: number
  fullName: string
  email: string
  role: string
}

const props = defineProps<{
  batches: LifeClassBatch[]
  coordinators: CoordinatorOption[]
  activeBatchId: number | null
  canManageBatches: boolean
}>()

const emit = defineEmits<{
  'select-batch': [batchId: number]
  'created-batch': [batchId: number]
  refresh: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
}>()

const { openConfirm } = useConfirmDialog()

const batchMenuItems = computed<AdminActionMenuItem[]>(() => {
  if (!props.canManageBatches) return []
  return [
    { id: 'edit', label: 'Edit Batch', icon: 'edit' },
    { id: 'delete', label: 'Delete Batch', icon: 'delete', tone: 'danger', dividerBefore: true },
  ]
})

function handleBatchAction(actionId: string, b: LifeClassBatch) {
  if (actionId === 'edit') {
    editingBatch.value = { ...b }
    sessionDates.value = Object.fromEntries(
      (b.sessions || []).map((s) => [s.id, s.sessionDate || '']),
    )
  } else if (actionId === 'delete') {
    deleteBatch(b)
  }
}

const showCreateModal = ref(false)

const createForm = reactive({
  batchCode: '',
  name: '',
  startDate: lifeclassTodayIso(),
  encounterDate: '',
  graduationDate: '',
  meetingSchedule: 'Every Sunday · 10:30 AM',
  coordinatorId: '' as number | '',
  status: 'active' as LifeClassBatchStatus,
  notes: '',
})
const creating = ref(false)

const editingBatch = ref<LifeClassBatch | null>(null)
const sessionDates = ref<Record<number, string>>({})
const editingSessions = computed(() => editingBatch.value?.sessions || [])

/** Classes edited before week dates could be changed may show dates their sessions don't have. */
const datesDisagree = computed(() => {
  const b = editingBatch.value
  if (!b || editingSessions.value.length === 0) return false
  const dateOf = (match: (s: LifeClassBatchSession) => boolean) =>
    editingSessions.value.find(match)?.sessionDate ?? null
  return (
    dateOf((s) => s.weekNumber === 1) !== b.startDate ||
    dateOf((s) => s.sessionType === 'encounter') !== b.encounterDate ||
    dateOf((s) => s.sessionType === 'graduation') !== b.graduationDate
  )
})
const savingEdit = ref(false)

function statusBadgeClass(status: LifeClassBatchStatus): string {
  if (status === 'active') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (status === 'upcoming') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  if (status === 'completed') return 'border-brand/45 bg-brand/15 text-brand'
  return 'border-white/20 bg-white/10 text-white/55'
}

function extractError(err: unknown, fallback: string): string {
  return (err as { data?: { statusMessage?: string } })?.data?.statusMessage || fallback
}

async function createBatch() {
  creating.value = true
  try {
    const res = await $fetch<{ ok: boolean; id: number; batchCode: string }>(
      '/api/lifeclass/batches',
      {
        method: 'POST',
        body: {
          batchCode: createForm.batchCode,
          name: createForm.name,
          startDate: createForm.startDate,
          encounterDate: createForm.encounterDate,
          graduationDate: createForm.graduationDate,
          meetingSchedule: createForm.meetingSchedule,
          coordinatorId: createForm.coordinatorId ? Number(createForm.coordinatorId) : null,
          status: createForm.status,
          notes: createForm.notes,
        },
      },
    )
    createForm.batchCode = ''
    createForm.name = ''
    createForm.encounterDate = ''
    createForm.graduationDate = ''
    createForm.notes = ''
    showCreateModal.value = false
    emit('notice', {
      type: 'success',
      text: `Created batch ${res.batchCode} with all 11 milestone sessions auto-generated.`,
    })
    emit('created-batch', res.id)
    emit('refresh')
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to create batch.') })
  } finally {
    creating.value = false
  }
}

async function saveBatchEdit() {
  if (!editingBatch.value) return
  savingEdit.value = true
  try {
    await $fetch(`/api/lifeclass/batches/${editingBatch.value.id}`, {
      method: 'PATCH',
      body: {
        name: editingBatch.value.name,
        sessions: editingSessions.value.map((s) => ({
          id: s.id,
          sessionDate: sessionDates.value[s.id],
        })),
        meetingSchedule: editingBatch.value.meetingSchedule,
        coordinatorId: editingBatch.value.coordinatorId || null,
        status: editingBatch.value.status,
        notes: editingBatch.value.notes || null,
      },
    })
    editingBatch.value = null
    emit('notice', { type: 'success', text: 'Class updated.' })
    emit('refresh')
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to update batch.') })
  } finally {
    savingEdit.value = false
  }
}

async function deleteBatch(b: LifeClassBatch) {
  const studentCount = b.studentCount ?? 0
  const ok = await openConfirm({
    tone: 'danger',
    eyebrow: 'Permanent Batch Deletion',
    title: `Delete "${b.name}"?`,
    itemLabel: `${b.batchCode} — ${b.name}`,
    itemMeta: `Status: ${b.status.toUpperCase()} · ${studentCount} enrolled ${studentCount === 1 ? 'student' : 'students'} · Starts ${formatLifeclassDate(b.startDate)}`,
    description:
      'Deleting this batch permanently removes all 11 milestone sessions, attendance records, enrolled students, and workbook activity checks associated with it. This action cannot be undone.',
    requireAckText:
      studentCount > 0
        ? `I understand this permanently deletes all ${studentCount} enrolled ${studentCount === 1 ? 'student' : 'students'}, attendance logs, and workbook records in this batch.`
        : undefined,
    confirmLabel: 'Yes, Delete Batch',
  })
  if (!ok) return
  try {
    await $fetch(`/api/lifeclass/batches/${b.id}`, { method: 'DELETE' })
    emit('notice', { type: 'success', text: `Deleted batch "${b.name}".` })
    emit('refresh')
  } catch (err) {
    emit('notice', { type: 'error', text: extractError(err, 'Failed to delete batch.') })
  }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-white/65">
        {{ batches.length }} {{ batches.length === 1 ? 'class' : 'classes' }}
      </p>
      <button
        v-if="canManageBatches"
        type="button"
        class="h-11 rounded-[4px] bg-brand px-5 text-sm font-extrabold text-ink hover:bg-brand-hover cursor-pointer"
        @click="showCreateModal = true"
      >
        + New class
      </button>
    </div>

    <p
      v-if="batches.length === 0"
      class="mt-4 rounded-[6px] border border-white/10 bg-[#111111] p-6 text-sm text-white/75"
    >
      {{
        canManageBatches
          ? 'No classes yet. Create one to start enrolling students.'
          : 'No classes yet. A LifeClass Admin can create one.'
      }}
    </p>

    <ul v-else class="mt-4 grid gap-3 lg:grid-cols-2 lg:gap-4">
      <li
        v-for="b in batches"
        :key="b.id"
        :class="[
          'flex flex-col justify-between gap-4 rounded-[6px] border p-4 sm:p-5',
          activeBatchId === b.id ? 'border-brand/60 bg-[#15120d]' : 'border-white/10 bg-[#111111]',
        ]"
      >
        <div>
          <div class="flex items-start justify-between gap-3">
            <h2 class="text-base font-extrabold leading-snug text-white">{{ b.name }}</h2>
            <span
              :class="[
                'shrink-0 rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
                statusBadgeClass(b.status),
              ]"
            >
              {{ b.status }}
            </span>
          </div>
          <p class="mt-1 text-xs text-white/65">
            {{ b.studentCount ?? 0 }} students · {{ b.meetingSchedule }} · {{ b.batchCode }}
          </p>
          <p v-if="b.coordinatorName" class="mt-0.5 text-xs text-white/65">
            Coordinator: {{ b.coordinatorName }}
          </p>
          <dl class="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt class="text-white/60">Starts</dt>
              <dd class="font-bold text-white">{{ formatLifeclassDate(b.startDate) }}</dd>
            </div>
            <div>
              <dt class="text-white/60">Encounter</dt>
              <dd class="font-bold text-white">{{ formatLifeclassDate(b.encounterDate) }}</dd>
            </div>
            <div>
              <dt class="text-white/60">Graduation</dt>
              <dd class="font-bold text-white">{{ formatLifeclassDate(b.graduationDate) }}</dd>
            </div>
          </dl>
          <p v-if="b.notes" class="mt-3 text-xs leading-relaxed text-white/75">{{ b.notes }}</p>
        </div>

        <div class="flex items-center justify-between gap-2">
          <p
            v-if="activeBatchId === b.id"
            class="flex min-h-11 items-center text-sm font-extrabold text-brand"
          >
            ✓ Viewing now
          </p>
          <button
            v-else
            type="button"
            :aria-label="`Switch to ${b.name}`"
            class="h-11 rounded-[4px] border border-white/15 px-4 text-sm font-extrabold text-white/80 hover:border-brand hover:text-brand cursor-pointer"
            @click="emit('select-batch', b.id)"
          >
            Switch to this class
          </button>

          <AdminActionMenu
            :items="batchMenuItems"
            :label="`More actions for ${b.name}`"
            size="md"
            @select="handleBatchAction($event, b)"
          />
        </div>
      </li>
    </ul>

    <!-- CREATE BATCH MODAL -->
    <AdminModal
      :open="showCreateModal && canManageBatches"
      eyebrow="New 63-Day Class"
      title="Create a Class"
      subtitle="All 11 sessions are added for you: Weeks 1–9, Encounter Weekend and Graduation."
      size="lg"
      @close="showCreateModal = false"
    >
      <form id="create-batch-form" class="space-y-4" @submit.prevent="createBatch">
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span :class="lifeclassLabelClass">Class name (required)</span>
            <input
              v-model="createForm.name"
              type="text"
              placeholder="e.g. LifeClass Batch 14 (2027)"
              required
              :class="lifeclassFieldClass"
            />
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Class code</span>
            <input
              v-model="createForm.batchCode"
              type="text"
              placeholder="Auto if blank (LC-2026-XXXX)"
              :class="lifeclassFieldClass"
            />
          </label>
        </div>

        <div class="grid gap-3 sm:grid-cols-3">
          <label class="block">
            <span :class="lifeclassLabelClass">Start date (required)</span>
            <input
              v-model="createForm.startDate"
              type="date"
              required
              :class="lifeclassFieldClass"
            />
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Encounter date</span>
            <input
              v-model="createForm.encounterDate"
              type="date"
              aria-describedby="create-batch-dates-hint"
              :class="lifeclassFieldClass"
            />
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Graduation date</span>
            <input
              v-model="createForm.graduationDate"
              type="date"
              aria-describedby="create-batch-dates-hint"
              :class="lifeclassFieldClass"
            />
          </label>
        </div>
        <p id="create-batch-dates-hint" class="text-xs text-white/60">
          Leave Encounter and Graduation empty to set them from the start date.
        </p>

        <label class="block">
          <span :class="lifeclassLabelClass">Meeting schedule (required)</span>
          <input
            v-model="createForm.meetingSchedule"
            type="text"
            required
            :class="lifeclassFieldClass"
          />
        </label>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span :class="lifeclassLabelClass">Coordinator</span>
            <select
              v-model="createForm.coordinatorId"
              :class="lifeclassFieldClass"
            >
              <option value="">Unassigned</option>
              <option v-for="c in coordinators" :key="c.id" :value="c.id">
                {{ c.fullName }}
              </option>
            </select>
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Status</span>
            <select
              v-model="createForm.status"
              :class="lifeclassFieldClass"
            >
              <option value="active">Active</option>
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        </div>

        <label class="block">
          <span :class="lifeclassLabelClass">Notes</span>
          <textarea
            v-model="createForm.notes"
            rows="2"
            placeholder="Venue, Encounter camp details, facilitator notes..."
            :class="lifeclassFieldClass"
          />
        </label>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2.5 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
          @click="showCreateModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="create-batch-form"
          :disabled="creating"
          class="rounded-[4px] bg-brand px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
        >
          {{ creating ? 'Creating...' : 'Create Class' }}
        </button>
      </template>
    </AdminModal>

    <!-- EDIT BATCH MODAL -->
    <AdminModal
      :open="Boolean(editingBatch && canManageBatches)"
      :eyebrow="editingBatch ? `Editing ${editingBatch.batchCode}` : 'Edit Batch'"
      :title="editingBatch?.name || 'Edit LifeClass Batch'"
      size="lg"
      @close="editingBatch = null"
    >
      <form
        v-if="editingBatch"
        id="edit-batch-form"
        class="space-y-4"
        @submit.prevent="saveBatchEdit"
      >
        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span :class="lifeclassLabelClass">Class name (required)</span>
            <input
              v-model="editingBatch.name"
              type="text"
              required
              :class="lifeclassFieldClass"
            />
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Meeting schedule</span>
            <input
              v-model="editingBatch.meetingSchedule"
              type="text"
              :class="lifeclassFieldClass"
            />
          </label>
        </div>

        <div v-if="editingSessions.length > 0" class="border-y border-white/10 py-4">
          <p v-if="datesDisagree" class="mb-3 text-xs font-semibold text-amber-300">
            The class was saved with different dates (starts
            {{ formatLifeclassDate(editingBatch.startDate) }}). Saving makes it match the dates below.
          </p>
          <LifeClassDatesEditor
            :key="editingBatch.id"
            v-model="sessionDates"
            :sessions="editingSessions"
          />
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block">
            <span :class="lifeclassLabelClass">Coordinator</span>
            <select
              v-model="editingBatch.coordinatorId"
              :class="lifeclassFieldClass"
            >
              <option :value="null">Unassigned</option>
              <option v-for="c in coordinators" :key="c.id" :value="c.id">
                {{ c.fullName }}
              </option>
            </select>
          </label>
          <label class="block">
            <span :class="lifeclassLabelClass">Status</span>
            <select
              v-model="editingBatch.status"
              :class="lifeclassFieldClass"
            >
              <option value="active">Active</option>
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        </div>

        <label class="block">
          <span :class="lifeclassLabelClass">Notes</span>
          <textarea
            v-model="editingBatch.notes"
            rows="2"
            :class="lifeclassFieldClass"
          />
        </label>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2.5 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer"
          @click="editingBatch = null"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="edit-batch-form"
          :disabled="savingEdit"
          class="rounded-[4px] bg-brand px-5 py-2.5 text-sm font-extrabold text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
        >
          {{ savingEdit ? 'Saving...' : 'Save Changes' }}
        </button>
      </template>
    </AdminModal>
  </div>
</template>
