<script setup lang="ts">
import type {
  LifeClassStudent,
  LifeClassWeekDaySlot,
  LifeClassWorkbookPart,
} from '../../../shared/types/admin'

const props = defineProps<{
  student: LifeClassStudent
  days: LifeClassWeekDaySlot[]
  checks: LifeclassWorkbookChecks
  uncountedParts: LifeClassWorkbookPart[]
  readOnly: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'toggle-day': [part: LifeClassWorkbookPart, dayIdx: number]
  'toggle-part': [part: LifeClassWorkbookPart]
  'toggle-all': []
}>()

const totals = computed(() => lifeclassWorkbookTotals(props.checks, props.uncountedParts))
const allTicked = computed(() => lifeclassAllTicked(props.checks))
</script>

<template>
  <li class="rounded-[5px] border border-white/10 bg-[#111111] px-1.5 pb-1.5">
    <div class="flex min-h-11 items-center justify-between gap-2 pl-1">
      <p class="min-w-0 py-1.5 text-sm font-extrabold leading-snug text-white">
        {{ student.fullName }}
        <span
          :class="[
            'ml-1 whitespace-nowrap text-xs font-bold tabular-nums',
            totals.done === totals.total ? 'text-emerald-300' : 'text-white/55',
          ]"
        >
          {{ totals.done }}/{{ totals.total }}
        </span>
      </p>
      <button
        v-if="!readOnly"
        type="button"
        :disabled="disabled"
        :aria-label="`${student.fullName}: ${allTicked ? 'clear all boxes' : 'check all boxes'}`"
        class="h-11 shrink-0 px-3 text-xs font-extrabold text-brand cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
        @click="emit('toggle-all')"
      >
        {{ allTicked ? 'Clear' : 'All' }}
      </button>
    </div>

    <div class="grid gap-[3px]">
      <div
        v-for="part in LIFECLASS_WORKBOOK_PARTS"
        :key="part.id"
        role="group"
        :aria-label="`${student.fullName}, ${part.name}`"
        class="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] gap-[3px]"
      >
        <component
          :is="readOnly ? 'span' : 'button'"
          :type="readOnly ? undefined : 'button'"
          :disabled="readOnly ? undefined : disabled"
          :aria-label="
            readOnly
              ? undefined
              : `${student.fullName}: ${checks[part.id].every(Boolean) ? 'clear' : 'check'} all 7 days of ${part.name}`
          "
          :class="[
            'flex h-11 items-center pl-0.5 text-left text-[11px] font-extrabold text-white/75',
            readOnly
              ? ''
              : 'cursor-pointer hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
          ]"
          @click="!readOnly && emit('toggle-part', part.id)"
        >
          {{ part.label }}
        </component>
        <component
          :is="readOnly ? 'span' : 'button'"
          v-for="(d, idx) in days"
          :key="d.dayNumber"
          :type="readOnly ? undefined : 'button'"
          :disabled="readOnly ? undefined : disabled"
          :aria-pressed="readOnly ? undefined : checks[part.id][idx]"
          :aria-label="
            readOnly ? undefined : `${student.fullName}, day ${d.dayNumber}, ${part.name}`
          "
          :class="[
            'flex h-11 flex-col text-[13px]',
            lifeclassBoxClass(
              Boolean(checks[part.id][idx]),
              lifeclassPartCounts(checks, uncountedParts, part.id),
              readOnly,
            ),
          ]"
          @click="!readOnly && emit('toggle-day', part.id, idx)"
        >
          {{ d.dayNumber }}
          <svg
            v-if="checks[part.id][idx]"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="3.4"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="mt-1 h-3 w-3"
            aria-hidden="true"
          >
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
          <span v-if="readOnly" class="sr-only">
            {{ checks[part.id][idx] ? 'done' : 'not done' }}
          </span>
        </component>
      </div>
    </div>
  </li>
</template>
