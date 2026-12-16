<script setup lang="ts">
import type { LifeClassCurriculumDay } from '../../../shared/types/admin'

const props = defineProps<{
  days: LifeClassCurriculumDay[]
  activeBatchId: number | null
  activeBatchName: string
  canManageActivities: boolean
}>()

const emit = defineEmits<{
  'open-week': [weekNumber: number]
  assigned: []
  notice: [payload: { type: 'success' | 'error'; text: string }]
}>()

const phaseFilter = ref<'all' | 'pre_encounter' | 'encounter' | 'post_encounter'>('all')
const weekFilter = ref<number | 'all'>('all')
const search = ref('')
const assigningDay = ref<number | null>(null)
const recentlyAssigned = ref<number[]>([])

const filteredDays = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.days.filter((d) => {
    if (phaseFilter.value !== 'all' && d.phase !== phaseFilter.value) return false
    if (weekFilter.value !== 'all' && d.weekNumber !== weekFilter.value) return false
    if (!q) return true
    return (
      d.dayTitle.toLowerCase().includes(q) ||
      d.weekTitle.toLowerCase().includes(q) ||
      d.liveTheLesson.toLowerCase().includes(q) ||
      d.rememberLesson.toLowerCase().includes(q) ||
      d.bibleReadings.toLowerCase().includes(q) ||
      `day ${d.dayNumber}`.includes(q)
    )
  })
})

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
  <div class="space-y-6">
    <!-- Header & Filters -->
    <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
            G12 LifeClass Student Book · 9 Weeks · 63 Days
          </p>
          <h2 class="mt-1 text-lg font-extrabold text-white">
            Complete 63-Day Curriculum &amp; Daily Activities
          </h2>
          <p class="mt-1 text-xs text-white/55">
            Pre-Encounter (Weeks 1–4), Encounter Weekend (Week 5), and Post-Encounter through Water
            Baptism Readiness (Weeks 6–9).
          </p>
        </div>

        <input
          v-model="search"
          type="text"
          placeholder="Search day, lesson, or scripture..."
          class="w-64 rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2 text-xs text-white focus:border-brand focus:outline-none"
        />
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
        <button
          v-for="p in ([
            { id: 'all', label: 'All 63 Days' },
            { id: 'pre_encounter', label: 'Pre-Encounter (W1–4)' },
            { id: 'encounter', label: 'Encounter (W5)' },
            { id: 'post_encounter', label: 'Post-Encounter (W6–9)' },
          ] as const)"
          :key="p.id"
          type="button"
          :class="[
            'rounded-[4px] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] cursor-pointer',
            phaseFilter === p.id
              ? 'bg-brand text-ink'
              : 'border border-white/15 bg-black/40 text-white/70 hover:text-white',
          ]"
          @click="
            phaseFilter = p.id;
            weekFilter = 'all'
          "
        >
          {{ p.label }}
        </button>

        <select
          v-model="weekFilter"
          class="ml-auto rounded-[4px] border border-white/15 bg-[#090909] px-3 py-1.5 text-xs font-bold text-white"
        >
          <option value="all">All Weeks (1–9)</option>
          <option v-for="w in 9" :key="w" :value="w">Week {{ w }}</option>
        </select>
      </div>
    </div>

    <!-- Curriculum Cards -->
    <div class="grid gap-4 md:grid-cols-2">
      <article
        v-for="d in filteredDays"
        :key="d.dayNumber"
        class="flex flex-col justify-between gap-4 rounded-[6px] border border-white/10 bg-[#111111] p-5"
      >
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-[4px] bg-brand px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-ink">
                Day {{ d.dayNumber }}
              </span>
              <span class="text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                Week {{ d.weekNumber }} · {{ phaseLabel(d.phase) }}
              </span>
            </div>
            <span
              v-if="d.dayNumber === 62"
              class="rounded-[4px] border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-300"
            >
              Baptism Checklist
            </span>
          </div>

          <div>
            <p class="text-[11px] font-semibold text-brand">{{ d.weekTitle }}</p>
            <h3 class="mt-0.5 text-base font-extrabold text-white">{{ d.dayTitle }}</h3>
          </div>

          <div class="rounded-[4px] border border-white/10 bg-black/45 p-3">
            <p class="text-[10px] font-extrabold uppercase tracking-[0.14em] text-brand">
              Live the Lesson (Student Activity)
            </p>
            <p class="mt-1 text-xs leading-relaxed text-white/85">{{ d.liveTheLesson }}</p>
          </div>

          <div class="grid gap-2 text-xs text-white/65">
            <p>
              <strong class="text-white/85">Remember the Lesson:</strong> "{{ d.rememberLesson }}"
            </p>
            <p>
              <strong class="text-white/85">Study the Word:</strong> {{ d.bibleReadings }}
            </p>
          </div>
        </div>

        <div
          v-if="activeBatchId"
          class="flex items-center justify-between gap-2 border-t border-white/10 pt-3"
        >
          <span class="text-[11px] text-white/45">
            Week {{ d.weekNumber }} · {{ activeBatchName }}
          </span>
          <button
            type="button"
            class="rounded-[4px] border border-brand/60 bg-brand/15 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-brand transition hover:bg-brand hover:text-ink cursor-pointer"
            @click="emit('open-week', d.weekNumber)"
          >
            {{ canManageActivities ? `Check Week ${d.weekNumber} →` : `View Week ${d.weekNumber} →` }}
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
