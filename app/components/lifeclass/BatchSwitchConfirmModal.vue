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
    <div
      class="flex max-h-full w-full max-w-md flex-col rounded-[6px] border border-brand/45 bg-[#111111] shadow-2xl"
    >
      <div class="space-y-4 overflow-y-auto p-5">
        <div>
          <h2
            id="batch-switch-modal-title"
            class="text-balance text-lg font-extrabold tracking-tight text-white"
          >
            Switch to {{ targetBatch.name }}?
          </h2>
          <p class="mt-1.5 text-sm leading-relaxed text-white/75">
            Students, attendance and workbooks will show this class.
            <template v-if="currentBatch">You're viewing {{ currentBatch.name }} now.</template>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-white/65">
          <span
            :class="[
              'rounded-[4px] border px-2 py-0.5 text-[11px] font-extrabold capitalize',
              statusBadgeClass(targetBatch.status),
            ]"
          >
            {{ targetBatch.status }}
          </span>
          <span>{{ targetBatch.batchCode }}</span>
          <span>{{ targetBatch.studentCount ?? 0 }} students</span>
          <span>Starts {{ formatLifeclassDate(targetBatch.startDate) }}</span>
        </div>

        <!-- Upcoming class: offer to activate it -->
        <div
          v-if="targetBatch.status === 'upcoming'"
          class="rounded-[4px] border border-amber-500/45 bg-amber-500/15 p-3.5 text-xs leading-relaxed text-white/80"
        >
          <p>This class is still marked Upcoming. Switching doesn't change that.</p>
          <label
            v-if="canManageBatches"
            class="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold text-white"
          >
            <input v-model="activateUpcoming" type="checkbox" class="h-5 w-5 shrink-0 accent-brand" />
            Also mark it Active
          </label>
        </div>

        <p
          v-else-if="targetBatch.status === 'completed' || targetBatch.status === 'archived'"
          class="rounded-[4px] border border-red-500/40 bg-red-500/10 p-3.5 text-xs leading-relaxed text-white/80"
        >
          This class is <strong>{{ targetBatch.status }}</strong>. Be careful not to enroll students
          or record attendance in a past class.
        </p>
      </div>

      <div class="flex shrink-0 justify-end gap-2.5 border-t border-white/10 px-5 py-3">
        <button
          type="button"
          :disabled="busy"
          class="h-11 rounded-[4px] border border-white/15 px-4 text-sm font-extrabold text-white/80 hover:text-white cursor-pointer max-sm:flex-1"
          @click="emit('cancel')"
        >
          Cancel
        </button>
        <button
          type="button"
          :disabled="busy"
          class="h-11 rounded-[4px] bg-brand px-5 text-sm font-extrabold text-ink hover:bg-brand-hover disabled:opacity-60 cursor-pointer max-sm:flex-1"
          @click="handleConfirm"
        >
          {{ busy ? 'Switching...' : activateUpcoming ? 'Switch & Activate' : 'Switch Class' }}
        </button>
      </div>
    </div>
  </div>
</template>
