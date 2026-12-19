<script setup lang="ts">
import type { LifeClassCurriculumDay } from '../../../shared/types/admin'
import LifeClassStrip from './LifeClassStrip.vue'

const props = defineProps<{
  days: LifeClassCurriculumDay[]
  activeBatchId: number | null
  activeBatchName: string
  currentWeek: number
  canManageActivities: boolean
}>()

const emit = defineEmits<{
  'open-week': [weekNumber: number]
  assigned: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
}>()

const selectedWeek = ref(props.currentWeek)
const search = ref('')
const assigningDay = ref<number | null>(null)
const recentlyAssigned = ref<number[]>([])

watch(
  () => props.activeBatchId,
  () => {
    selectedWeek.value = props.currentWeek
  },
)

const weekItems = computed(() =>
  Array.from({ length: 9 }, (_, i) => {
    const days = props.days.filter((d) => d.weekNumber === i + 1)
    return {
      id: i + 1,
      label: `Week ${i + 1}`,
      detail: `Days ${days[0]?.dayNumber}–${days.at(-1)?.dayNumber}`,
    }
  }),
)

// One week at a time; searching looks through all 63 days.
const shownDays = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return props.days.filter((d) => d.weekNumber === selectedWeek.value)
  return props.days.filter(
    (d) =>
      `day ${d.dayNumber}` === q ||
      [d.dayTitle, d.weekTitle, d.liveTheLesson, d.rememberLesson, d.bibleReadings].some((text) =>
        text.toLowerCase().includes(q),
      ),
  )
})

function selectWeek(week: number) {
  search.value = ''
  selectedWeek.value = week
}

async function assignToBatch(day: LifeClassCurriculumDay) {
  if (!props.activeBatchId) {
    emit('notice', { type: 'error', text: 'Select an active LifeClass batch first.' })
    return
  }
  assigningDay.value = day.dayNumber
  try {
    await $fetch('/api/lifeclass/activities', {
      method: 'POST',
      body: {
        batchId: props.activeBatchId,
        fromCurriculumDay: day.dayNumber,
      },
    })
    if (!recentlyAssigned.value.includes(day.dayNumber)) {
      recentlyAssigned.value.push(day.dayNumber)
    }
    emit('notice', {
      type: 'success',
      text: `Assigned Day ${day.dayNumber} ("${day.dayTitle}") to ${props.activeBatchName}.`,
    })
    emit('assigned')
  } catch (err: unknown) {
    emit('notice', {
      type: 'error',
      text:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Failed to assign day activity.',
    })
  } finally {
    assigningDay.value = null
  }
}

function phaseLabel(phase: LifeClassCurriculumDay['phase']): string {
  if (phase === 'pre_encounter') return 'Pre-Encounter'
  if (phase === 'encounter') return 'Encounter Week'
  return 'Post-Encounter'
}
</script>

<template>
  <div>
    <p v-if="days.length === 0" class="text-sm text-white/60">
      Loading lessons. If nothing appears, reload the page.
    </p>

    <template v-else>
      <input
        v-model="search"
        type="search"
        placeholder="Search all 63 lessons..."
        aria-label="Search all 63 lessons by day, title or scripture"
        class="mb-4 h-11 w-full rounded-[4px] border border-white/15 bg-[#111111] px-3 text-sm text-white focus:border-brand focus:outline-none sm:w-80"
      />

      <LifeClassStrip
        :items="weekItems"
        :selected-id="search.trim() ? null : selectedWeek"
        label="Choose a week"
        @select="selectWeek"
      />

      <p v-if="search.trim()" role="status" class="mt-3 text-sm text-white/65">
        {{ shownDays.length }} {{ shownDays.length === 1 ? 'lesson matches' : 'lessons match' }}
        “{{ search.trim() }}”
      </p>
      <div v-else-if="shownDays[0]" class="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="text-balance text-xl font-extrabold tracking-tight text-white">
            {{ shownDays[0].weekTitle }}
          </h2>
          <p class="mt-1 text-xs text-white/60">
            Week {{ selectedWeek }} · {{ phaseLabel(shownDays[0].phase) }}
          </p>
        </div>
        <button
          v-if="activeBatchId"
          type="button"
          class="h-11 rounded-[4px] border border-brand/50 bg-brand/15 px-4 text-sm font-extrabold text-brand hover:bg-brand hover:text-ink cursor-pointer"
          @click="emit('open-week', selectedWeek)"
        >
          {{ canManageActivities ? 'Check' : 'View' }} Week {{ selectedWeek }} workbooks
        </button>
      </div>

      <ul
        v-if="shownDays.length > 0"
        class="mt-4 divide-y divide-white/8 rounded-[6px] border border-white/10 bg-[#111111]"
      >
        <li v-for="d in shownDays" :key="d.dayNumber">
          <details class="group">
            <summary
              class="flex min-h-14 items-center gap-3 px-4 py-2.5 hover:bg-white/8 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
            >
              <span class="w-12 shrink-0 text-xs font-extrabold tabular-nums text-brand">
                Day {{ d.dayNumber }}
              </span>
              <span class="min-w-0 flex-1 text-sm font-extrabold leading-snug text-white">
                {{ d.dayTitle }}
                <span v-if="search.trim()" class="block text-xs font-normal text-white/60">
                  Week {{ d.weekNumber }}
                </span>
                <span
                  v-else-if="d.dayNumber === 62"
                  class="block text-xs font-bold text-emerald-300"
                >
                  Baptism checklist
                </span>
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.4"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="h-4 w-4 shrink-0 text-white/55 group-open:rotate-180"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </summary>
            <div class="max-w-[70ch] space-y-4 px-4 pb-5 pt-1 text-sm leading-relaxed text-white/85">
              <div>
                <h3 class="text-xs font-bold text-white/60">Live the lesson</h3>
                <p class="mt-0.5">{{ d.liveTheLesson }}</p>
              </div>
              <div>
                <h3 class="text-xs font-bold text-white/60">Remember the lesson</h3>
                <p class="mt-0.5">“{{ d.rememberLesson }}”</p>
              </div>
              <div>
                <h3 class="text-xs font-bold text-white/60">Study the Word</h3>
                <p class="mt-0.5">{{ d.bibleReadings }}</p>
              </div>
            </div>
          </details>
        </li>
      </ul>
    </template>
  </div>
</template>
