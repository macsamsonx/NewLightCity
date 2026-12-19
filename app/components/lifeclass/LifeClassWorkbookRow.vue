<script setup lang="ts">
import type {
  LifeClassStudent,
  LifeClassWeekDaySlot,
  LifeClassWorkbookPart,
} from '../../../shared/types/admin'

/** One student in the desktop table: a row for each part of the book page. */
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
  <tbody class="border-t border-white/10">
    <tr v-for="(part, partIdx) in LIFECLASS_WORKBOOK_PARTS" :key="part.id">
      <th
        v-if="partIdx === 0"
        scope="rowgroup"
        rowspan="3"
        class="py-3 pl-4 pr-2 align-top font-normal"
      >
        <span class="block font-extrabold leading-snug text-white">{{ student.fullName }}</span>
        <span class="block text-[11px] text-white/55">{{ student.studentCode }}</span>
      </th>
      <th scope="row" :class="partIdx === 0 ? 'pt-2' : partIdx === 2 ? 'pb-2' : ''">
        <component
          :is="readOnly ? 'span' : 'button'"
          :type="readOnly ? undefined : 'button'"
          :disabled="readOnly ? undefined : disabled"
          :title="
            readOnly
              ? undefined
              : `${checks[part.id].every(Boolean) ? 'Clear' : 'Check'} all 7 days of ${part.name}`
          "
          :aria-label="
            readOnly
              ? undefined
              : `${student.fullName}: ${checks[part.id].every(Boolean) ? 'clear' : 'check'} all 7 days of ${part.name}`
          "
          :class="[
            'flex h-11 w-full items-center px-2 lg:h-9 text-left text-xs font-extrabold text-white/75',
            readOnly
              ? ''
              : 'cursor-pointer hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
          ]"
          @click="!readOnly && emit('toggle-part', part.id)"
        >
          {{ part.label }}
        </component>
      </th>
      <td
        v-for="(d, idx) in days"
        :key="d.dayNumber"
        :class="['px-0.5 py-0.5', partIdx === 0 ? 'pt-2' : partIdx === 2 ? 'pb-2' : '']"
      >
        <component
          :is="readOnly ? 'span' : 'button'"
          :type="readOnly ? undefined : 'button'"
          :disabled="readOnly ? undefined : disabled"
          :aria-pressed="readOnly ? undefined : checks[part.id][idx]"
          :aria-label="
            readOnly ? undefined : `${student.fullName}, day ${d.dayNumber}, ${part.name}`
          "
          :class="[
            'flex h-11 w-full min-w-11 gap-1 text-xs lg:h-9',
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
            class="h-3 w-3"
            aria-hidden="true"
          >
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
          <span v-if="readOnly" class="sr-only">
            {{ checks[part.id][idx] ? 'done' : 'not done' }}
          </span>
        </component>
      </td>
      <td
        v-if="partIdx === 0"
        rowspan="3"
        class="py-2 pl-2 pr-4 text-right align-top"
      >
        <span
          :class="[
            'flex h-11 items-center justify-end lg:h-9 font-extrabold tabular-nums',
            totals.done === totals.total ? 'text-emerald-300' : 'text-white/65',
          ]"
        >
          {{ totals.done }}/{{ totals.total }}
        </span>
        <button
          v-if="!readOnly"
          type="button"
          :disabled="disabled"
          :aria-label="`${student.fullName}: ${allTicked ? 'clear all boxes' : 'check all boxes'}`"
          class="-mr-2 h-11 px-2 lg:h-9 text-xs font-extrabold text-brand cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          @click="emit('toggle-all')"
        >
          {{ allTicked ? 'Clear' : 'All' }}
        </button>
      </td>
    </tr>
  </tbody>
</template>
