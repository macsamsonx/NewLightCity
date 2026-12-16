<script setup lang="ts">
import type { LifeClassBatch, LifeClassBatchStatus } from '../../../shared/types/admin'
import AdminModal from '../admin/AdminModal.vue'
import AdminActionMenu, { type AdminActionMenuItem } from '../admin/AdminActionMenu.vue'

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
  } else if (actionId === 'delete') {
    deleteBatch(b)
  }
}

const todayIso = new Date().toISOString().slice(0, 10)
const showCreateModal = ref(false)

const createForm = reactive({
  batchCode: '',
  name: '',
  startDate: todayIso,
  encounterDate: '',
  graduationDate: '',
  meetingSchedule: 'Every Sunday · 10:30 AM',
  coordinatorId: '' as number | '',
  status: 'active' as LifeClassBatchStatus,
  notes: '',
})
const creating = ref(false)

const editingBatch = ref<LifeClassBatch | null>(null)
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
        startDate: editingBatch.value.startDate,
        encounterDate: editingBatch.value.encounterDate || null,
        graduationDate: editingBatch.value.graduationDate || null,
        meetingSchedule: editingBatch.value.meetingSchedule,
        coordinatorId: editingBatch.value.coordinatorId || null,
        status: editingBatch.value.status,
        notes: editingBatch.value.notes || null,
      },
    })
    editingBatch.value = null
    emit('notice', { type: 'success', text: 'Batch updated.' })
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
    itemMeta: `Status: ${b.status.toUpperCase()} · ${studentCount} enrolled ${studentCount === 1 ? 'student' : 'students'} · Starts ${b.startDate}`,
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
  <div class="space-y-6">
    <!-- Top Toolbar -->
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
          63-Day LifeClass Cohorts
        </p>
        <h2 class="mt-0.5 text-lg font-extrabold text-white">
          LifeClass Batches ({{ batches.length }})
        </h2>
        <p class="mt-0.5 text-xs text-white/55">
          {{
            canManageBatches
              ? 'Each new batch auto-generates 11 milestone sessions (Weeks 1–9, Encounter Weekend & Water Baptism Graduation).'
              : 'View-only batch directory. Batch creation and deletion are managed by LifeClass Admin.'
          }}
        </p>
      </div>

      <button
        v-if="canManageBatches"
        type="button"
        class="rounded-[4px] bg-brand px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink transition hover:bg-brand-hover cursor-pointer"
        @click="showCreateModal = true"
      >
        + Create LifeClass Batch
      </button>
    </div>

    <!-- Empty State -->
    <div
      v-if="batches.length === 0"
      class="rounded-[6px] border border-dashed border-brand/40 bg-[#111111] p-10 text-center"
    >
      <p class="text-sm font-bold text-white/75">No LifeClass batches created yet.</p>
      <button
        v-if="canManageBatches"
        type="button"
        class="mt-4 rounded-[4px] bg-brand px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-ink hover:bg-brand-hover cursor-pointer"
        @click="showCreateModal = true"
      >
        + Create Your First Batch
      </button>
    </div>

    <!-- Full-Width 2-Column Batch Grid -->
    <div v-else class="grid gap-4 lg:grid-cols-2">
      <article
        v-for="b in batches"
        :key="b.id"
        :class="[
          'flex flex-col justify-between gap-4 rounded-[6px] border p-5',
          activeBatchId === b.id
            ? 'border-brand/60 bg-[#15120d]'
            : 'border-white/10 bg-[#111111]',
        ]"
      >
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono text-xs font-extrabold text-brand">{{ b.batchCode }}</span>
            <span
              :class="[
                'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em]',
                statusBadgeClass(b.status),
              ]"
            >
              {{ b.status }}
            </span>
            <span class="text-xs font-bold text-white/55">
              {{ b.studentCount ?? 0 }} students
            </span>
          </div>
          <h3 class="mt-2 text-base font-extrabold text-white">{{ b.name }}</h3>
          <p class="mt-1 text-xs text-white/60">
            {{ b.meetingSchedule }}
            <span v-if="b.coordinatorName"> · Coordinator: {{ b.coordinatorName }}</span>
          </p>
          <p class="mt-2 text-[11px] text-white/45">
            Start: {{ b.startDate }} · Encounter: {{ b.encounterDate || 'TBD' }} · Graduation:
            {{ b.graduationDate || 'TBD' }}
          </p>
          <p v-if="b.notes" class="mt-2 text-xs text-white/65">{{ b.notes }}</p>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3.5">
          <span
            v-if="activeBatchId === b.id"
            class="inline-flex items-center rounded-[4px] bg-brand px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-ink"
          >
            Currently Viewing ✓
          </span>
          <button
            v-else
            type="button"
            class="rounded-[4px] border border-white/15 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/80 transition hover:border-brand hover:text-brand cursor-pointer"
            @click="emit('select-batch', b.id)"
          >
            Open / Switch
          </button>

          <AdminActionMenu
            :items="batchMenuItems"
            :label="`More actions for ${b.name}`"
            size="md"
            @select="handleBatchAction($event, b)"
          />
        </div>
      </article>
    </div>

    <!-- CREATE BATCH MODAL -->
    <AdminModal
      :open="showCreateModal && canManageBatches"
      eyebrow="New 63-Day Cohort"
      title="Create LifeClass Batch"
      subtitle="Automatically generates all 11 milestone sessions (Weeks 1–4, Encounter Weekend, Weeks 5–9 & Water Baptism Graduation)."
      size="lg"
      @close="showCreateModal = false"
    >
      <form id="create-batch-form" class="space-y-4" @submit.prevent="createBatch">
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Batch Name *
            </label>
            <input
              v-model="createForm.name"
              type="text"
              placeholder="e.g. LifeClass Batch 14 (2027)"
              required
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Batch Code (Optional)
            </label>
            <input
              v-model="createForm.batchCode"
              type="text"
              placeholder="Auto if blank (LC-2026-XXXX)"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-3">
          <div>
            <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Start Date *
            </label>
            <input
              v-model="createForm.startDate"
              type="date"
              required
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Encounter Date
            </label>
            <input
              v-model="createForm.encounterDate"
              type="date"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
            />
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Graduation Date
            </label>
            <input
              v-model="createForm.graduationDate"
              type="date"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
            Meeting Schedule *
          </label>
          <input
            v-model="createForm.meetingSchedule"
            type="text"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
          />
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Assigned Coordinator
            </label>
            <select
              v-model="createForm.coordinatorId"
              class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
            >
              <option value="">Unassigned</option>
              <option v-for="c in coordinators" :key="c.id" :value="c.id">
                {{ c.fullName }}
              </option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Status
            </label>
            <select
              v-model="createForm.status"
              class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
            >
              <option value="active">Active</option>
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div>
          <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
            Batch Notes (Optional)
          </label>
          <textarea
            v-model="createForm.notes"
            rows="2"
            placeholder="Venue, Encounter camp details, facilitator notes..."
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white focus:border-brand focus:outline-none"
          />
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="showCreateModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="create-batch-form"
          :disabled="creating"
          class="rounded-[4px] bg-brand px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
        >
          {{ creating ? 'Creating...' : 'Create Batch & 11 Sessions →' }}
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
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Batch Name *
            </label>
            <input
              v-model="editingBatch.name"
              type="text"
              required
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Meeting Schedule
            </label>
            <input
              v-model="editingBatch.meetingSchedule"
              type="text"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-3">
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Start Date
            </label>
            <input
              v-model="editingBatch.startDate"
              type="date"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Encounter Date
            </label>
            <input
              v-model="editingBatch.encounterDate"
              type="date"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Graduation Date
            </label>
            <input
              v-model="editingBatch.graduationDate"
              type="date"
              class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Assigned Coordinator
            </label>
            <select
              v-model="editingBatch.coordinatorId"
              class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2 text-sm text-white"
            >
              <option :value="null">Unassigned</option>
              <option v-for="c in coordinators" :key="c.id" :value="c.id">
                {{ c.fullName }}
              </option>
            </select>
          </div>
          <div>
            <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
              Lifecycle Status
            </label>
            <select
              v-model="editingBatch.status"
              class="w-full rounded-[4px] border border-white/15 bg-[#090909] px-3 py-2 text-sm text-white"
            >
              <option value="active">Active</option>
              <option value="upcoming">Upcoming</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>

        <div>
          <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/60">
            Batch Notes
          </label>
          <textarea
            v-model="editingBatch.notes"
            rows="2"
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
          />
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="editingBatch = null"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="edit-batch-form"
          :disabled="savingEdit"
          class="rounded-[4px] bg-brand px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
        >
          {{ savingEdit ? 'Saving...' : 'Save Batch Changes' }}
        </button>
      </template>
    </AdminModal>
  </div>
</template>
