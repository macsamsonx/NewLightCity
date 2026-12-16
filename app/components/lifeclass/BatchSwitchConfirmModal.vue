<script setup lang="ts">
import type { LifeClassBatch } from '../../../shared/types/admin'

const props = defineProps<{
  currentBatch: LifeClassBatch | null
  targetBatch: LifeClassBatch | null
  canManageBatches: boolean
  busy?: boolean
}>()

const emit = defineEmits<{
  cancel: []
  confirm: [payload: { batchId: number; activateStatus: boolean }]
}>()

const activateUpcoming = ref(false)

watch(
  () => props.targetBatch?.id,
  () => {
    activateUpcoming.value = false
  },
)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.targetBatch && !props.busy) {
    emit('cancel')
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

function statusBadgeClass(status: LifeClassBatch['status']): string {
  if (status === 'active') return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
  if (status === 'upcoming') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  if (status === 'completed') return 'border-brand/45 bg-brand/15 text-brand'
  return 'border-white/20 bg-white/10 text-white/55'
}

function handleConfirm() {
  if (!props.targetBatch) return
  emit('confirm', {
    batchId: props.targetBatch.id,
    activateStatus:
      props.canManageBatches &&
      props.targetBatch.status === 'upcoming' &&
      activateUpcoming.value,
  })
}
</script>

<template>
  <div
    v-if="targetBatch"
    role="dialog"
    aria-modal="true"
    aria-labelledby="batch-switch-modal-title"
    class="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(17,17,17,0.62)] p-4 backdrop-blur-[2px]"
    @click.self="!busy && emit('cancel')"
  >
    <div class="w-full max-w-lg rounded-[6px] border border-amber-500/45 bg-[#111111] p-6 shadow-2xl">
      <!-- Header -->
      <div class="flex items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <div
            class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-amber-500/45 bg-amber-500/15 text-amber-300"
            aria-hidden="true"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4.5 w-4.5"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>
          <div>
            <p class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
              Caution · Confirm Batch Switch
            </p>
            <h2
              id="batch-switch-modal-title"
              class="mt-1 text-lg font-extrabold tracking-tight text-white"
            >
              Switch workspace to {{ targetBatch.name }}?
            </h2>
          </div>
        </div>

        <button
          type="button"
          :disabled="busy"
          aria-label="Close modal"
          class="rounded-[4px] px-2 py-1 text-xs font-bold text-white/55 hover:text-white cursor-pointer"
          @click="emit('cancel')"
        >
          ✕
        </button>
      </div>

      <!-- Current -> Target Batch Comparison -->
      <div class="mt-5 grid gap-3 sm:grid-cols-2">
        <div
          v-if="currentBatch"
          class="rounded-[4px] border border-white/10 bg-black/40 p-3.5"
        >
          <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/45">
            Currently Viewing
          </p>
          <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span class="font-mono text-[10px] font-bold text-brand">
              {{ currentBatch.batchCode }}
            </span>
            <span
              :class="[
                'rounded-[4px] border px-1.5 py-0.5 text-[9px] font-extrabold uppercase',
                statusBadgeClass(currentBatch.status),
              ]"
            >
              {{ currentBatch.status }}
            </span>
          </div>
          <p class="mt-1 text-xs font-extrabold text-white">{{ currentBatch.name }}</p>
          <p class="mt-0.5 text-[11px] text-white/50">
            {{ currentBatch.studentCount ?? 0 }} students
          </p>
        </div>

        <div class="rounded-[4px] border border-brand/50 bg-[#15120d] p-3.5">
          <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-brand">
            Switching To
          </p>
          <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span class="font-mono text-[10px] font-bold text-brand">
              {{ targetBatch.batchCode }}
            </span>
            <span
              :class="[
                'rounded-[4px] border px-1.5 py-0.5 text-[9px] font-extrabold uppercase',
                statusBadgeClass(targetBatch.status),
              ]"
            >
              {{ targetBatch.status }}
            </span>
          </div>
          <p class="mt-1 text-xs font-extrabold text-white">{{ targetBatch.name }}</p>
          <p class="mt-0.5 text-[11px] text-white/55">
            {{ targetBatch.studentCount ?? 0 }} students · Starts {{ targetBatch.startDate }}
          </p>
        </div>
      </div>

      <!-- Workspace Impact Notice -->
      <div class="mt-4 space-y-2.5">
        <div class="rounded-[4px] border border-white/10 bg-black/40 p-3.5 text-xs leading-relaxed text-white/75">
          <p class="font-extrabold text-white">Workspace Scope Notice</p>
          <p class="mt-1">
            Switching changes which batch is loaded across <strong>Students</strong>,
            <strong>Attendance (11 Sessions)</strong>, <strong>Activities &amp; Checking</strong>,
            and <strong>63-Day Book</strong> assignments. Any new enrollments or attendance saved
            will apply to <strong>{{ targetBatch.name }}</strong>.
          </p>
        </div>

        <!-- Status-Specific Warning for Upcoming / Completed / Archived -->
        <div
          v-if="targetBatch.status === 'upcoming'"
          class="rounded-[4px] border border-amber-500/45 bg-amber-500/15 p-3.5 text-xs leading-relaxed text-amber-300"
        >
          <p class="font-extrabold uppercase tracking-[0.1em]">
            Warning: Upcoming Cohort (Starts {{ targetBatch.startDate }})
          </p>
          <p class="mt-1 text-white/80">
            Opening this batch only switches your workspace view — its lifecycle status will remain
            <strong>UPCOMING</strong> (not automatically activated) unless you opt in below.
          </p>

          <label
            v-if="canManageBatches"
            class="mt-3 flex cursor-pointer items-center gap-2 rounded-[4px] border border-amber-500/35 bg-black/35 px-3 py-2 text-xs font-bold text-white"
          >
            <input v-model="activateUpcoming" type="checkbox" class="accent-brand" />
            <span>Also change this batch's status from UPCOMING to ACTIVE</span>
          </label>
        </div>

        <div
          v-else-if="targetBatch.status === 'completed' || targetBatch.status === 'archived'"
          class="rounded-[4px] border border-red-500/40 bg-red-500/10 p-3.5 text-xs leading-relaxed text-red-300"
        >
          <p class="font-extrabold uppercase tracking-[0.1em]">
            Caution: {{ targetBatch.status }} Cohort
          </p>
          <p class="mt-1 text-white/80">
            This cohort is marked <strong>{{ targetBatch.status.toUpperCase() }}</strong>. Be
            careful not to enroll new students or record attendance into a past batch.
          </p>
        </div>
      </div>

      <!-- Footer Actions -->
      <div class="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-4">
        <button
          type="button"
          :disabled="busy"
          class="rounded-[4px] border border-white/15 px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 transition hover:border-white/25 hover:text-white cursor-pointer"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          type="button"
          :disabled="busy"
          class="rounded-[4px] bg-brand px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink transition hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
          @click="handleConfirm"
        >
          {{
            busy
              ? 'Switching...'
              : activateUpcoming
                ? 'Confirm, Activate & Switch →'
                : 'Confirm & Switch Batch →'
          }}
        </button>
      </div>
    </div>
  </div>
</template>
