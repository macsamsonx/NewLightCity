<script setup lang="ts">
import type { LifeClassStudent, LifeClassStudentGender } from '../../../shared/types/admin'

const props = defineProps<{
  students: LifeClassStudent[]
}>()

const selected = defineModel<'all' | LifeClassStudentGender>({ required: true })

const options = computed(() => [
  { id: 'all' as const, label: 'All', count: props.students.length },
  {
    id: 'male' as const,
    label: 'Male',
    count: props.students.filter((s) => s.gender === 'male').length,
  },
  {
    id: 'female' as const,
    label: 'Female',
    count: props.students.filter((s) => s.gender === 'female').length,
  },
])
</script>

<template>
  <div
    role="group"
    aria-label="Filter students by gender"
    class="inline-flex rounded-[4px] border border-white/15 bg-[#111111]"
  >
    <button
      v-for="opt in options"
      :key="opt.id"
      type="button"
      :aria-pressed="selected === opt.id"
      :class="[
        'h-11 rounded-[3px] px-3 text-xs font-extrabold tabular-nums cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
        selected === opt.id ? 'bg-brand text-ink' : 'text-white/65 hover:text-white',
      ]"
      @click="selected = opt.id"
    >
      {{ opt.label }} ({{ opt.count }})
    </button>
  </div>
</template>
