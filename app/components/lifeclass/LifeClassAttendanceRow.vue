<script setup lang="ts">
import type {
  LifeClassAttendanceStatus,
  LifeClassStudent,
} from '../../../shared/types/admin'

const props = defineProps<{
  student: LifeClassStudent
  /** null = nothing recorded yet (read-only view) */
  status: LifeClassAttendanceStatus | null
  remarks: string
  readOnly: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:status': [status: LifeClassAttendanceStatus]
  'update:remarks': [remarks: string]
  move: [direction: 'up' | 'down']
}>()

const noteOpen = ref(false)
const noteInput = ref<HTMLInputElement | null>(null)
const showNote = computed(() => noteOpen.value || Boolean(props.remarks))

const statusLabel = computed(() => props.status || 'Not recorded')

// Late and excused can't be chosen any more, but records saved with them still show as they were.
const rowClass = computed(() => {
  if (props.status === 'absent') return 'border-red-400/50 bg-red-500/10'
  if (props.status === 'late') return 'border-amber-400/50 bg-amber-500/15'
  if (props.status === 'excused') return 'border-sky-400/50 bg-sky-500/12'
  return 'border-white/10 bg-[#111111]'
})

const statusTextClass = computed(() => {
  if (props.status === 'present') return 'text-emerald-300'
  if (props.status === 'late') return 'text-amber-300'
  if (props.status === 'absent') return 'text-red-300'
  if (props.status === 'excused') return 'text-sky-300'
  return 'text-white/55'
})

const statusPillClass = computed(() => {
  if (props.status === 'present') return 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
  if (props.status === 'late') return 'border-amber-400/50 bg-amber-500/20 text-amber-300'
  if (props.status === 'absent') return 'border-red-400/50 bg-red-500/20 text-red-300'
  if (props.status === 'excused') return 'border-sky-400/50 bg-sky-500/20 text-sky-300'
  return 'border-white/15 bg-white/5 text-white/55'
})

const mainAttrs = computed(() =>
  props.readOnly
    ? {}
    : {
        type: 'button',
        disabled: props.disabled,
        'data-roll-main': '',
        'aria-label': `${props.student.fullName}, ${statusLabel.value}. Mark ${props.status === 'present' ? 'absent' : 'present'}`,
        onClick: toggleMain,
        onKeydown,
      },
)

function toggleMain() {
  emit('update:status', props.status === 'present' ? 'absent' : 'present')
}

const KEY_STATUS: Record<string, LifeClassAttendanceStatus> = {
  p: 'present',
  a: 'absent',
}

function onKeydown(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    emit('move', event.key === 'ArrowDown' ? 'down' : 'up')
    return
  }
  const next = KEY_STATUS[event.key.toLowerCase()]
  if (next) {
    event.preventDefault()
    emit('update:status', next)
  }
}

async function toggleNote() {
  if (noteOpen.value && !props.remarks) {
    noteOpen.value = false
    return
  }
  noteOpen.value = true
  await nextTick()
  noteInput.value?.focus()
}
</script>

<template>
  <li :class="['rounded-[5px] border', rowClass]">
    <div class="flex items-stretch">
      <component
        :is="readOnly ? 'div' : 'button'"
        v-bind="mainAttrs"
        :class="[
          'flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-[4px] px-3 py-2 text-left',
          readOnly
            ? ''
            : 'cursor-pointer hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-brand',
        ]"
      >
        <span
          :class="[
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
            statusPillClass,
          ]"
          aria-hidden="true"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-4 w-4"
          >
            <path v-if="status === 'present'" d="m5 12.5 4.5 4.5L19 7.5" />
            <path v-else-if="status === 'absent'" d="M6 6l12 12M18 6 6 18" />
            <path v-else-if="status === 'late'" d="M12 6v6l4 2.5" />
            <path v-else d="M6 12h12" />
          </svg>
        </span>
        <span class="min-w-0">
          <span class="block text-sm font-extrabold leading-snug text-white">
            {{ student.fullName }}
          </span>
          <span class="mt-0.5 block text-[11px] text-white/55">
            <span :class="['font-extrabold uppercase tracking-[0.08em]', statusTextClass]">
              {{ statusLabel }}
            </span>
            <span class="hidden sm:inline"> · {{ student.studentCode }}</span>
            <span v-if="student.cellLeaderName" class="hidden sm:inline">
              · {{ student.cellLeaderName }}
            </span>
          </span>
        </span>
      </component>

      <div v-if="!readOnly" class="flex shrink-0 items-center pr-1.5">
        <button
          type="button"
          :disabled="disabled"
          :aria-expanded="showNote"
          :aria-label="`${student.fullName}: ${remarks ? 'edit' : 'add'} note`"
          title="Note"
          :class="[
            'flex h-11 w-11 items-center justify-center rounded-[4px] border border-white/15 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand',
            remarks ? 'bg-brand/15 text-brand' : 'text-white/65 hover:text-white',
          ]"
          @click="toggleNote"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </button>
      </div>
    </div>

    <div v-if="readOnly ? remarks : showNote" class="px-3 pb-3">
      <p v-if="readOnly" class="pl-11 text-xs text-white/65">{{ remarks }}</p>
      <input
        v-else
        ref="noteInput"
        :value="remarks"
        :disabled="disabled"
        type="text"
        maxlength="255"
        placeholder="Add a note..."
        :aria-label="`Note for ${student.fullName}`"
        class="h-11 w-full rounded-[4px] border border-white/15 bg-black/50 px-3 text-sm text-white focus:border-brand focus:outline-none"
        @focus="noteOpen = true"
        @input="emit('update:remarks', ($event.target as HTMLInputElement).value)"
      />
    </div>
  </li>
</template>
