<script setup lang="ts">
import type { LifeClassStudent } from '../../../shared/types/admin'
import AdminActionMenu, { type AdminActionMenuItem } from '../admin/AdminActionMenu.vue'

const props = defineProps<{
  student: LifeClassStudent
  /** Why this student needs follow-up; empty when they don't. */
  reasons: string[]
  menuItems: AdminActionMenuItem[]
}>()

const emit = defineEmits<{
  open: []
  action: [actionId: string]
}>()

const details = computed(() =>
  [
    props.student.gender,
    props.student.status === 'active' ? null : props.student.status,
    props.student.cellLeaderName,
  ]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <li class="flex items-start rounded-[5px] border border-white/10 bg-[#111111]">
    <button
      type="button"
      :aria-label="`Open report for ${student.fullName}`"
      class="min-h-14 min-w-0 flex-1 rounded-[4px] py-2.5 pl-3 pr-2 text-left hover:bg-white/8 cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
      @click="emit('open')"
    >
      <span class="block text-sm font-extrabold leading-snug text-white">
        {{ student.fullName }}
      </span>
      <span v-if="details" class="mt-0.5 block text-xs capitalize text-white/60">
        {{ details }}
      </span>
      <span v-if="student.metrics" class="mt-1 flex flex-wrap gap-x-4 text-xs text-white/60">
        <span>
          Attendance
          <strong
            :class="[
              'font-extrabold tabular-nums',
              lifeclassAttendanceTextClass(student.metrics.attendancePercent),
            ]"
          >
            {{
              student.metrics.attendancePercent === null
                ? '–'
                : `${student.metrics.attendancePercent}%`
            }}
          </strong>
        </span>
        <span>
          Grade
          <strong
            :class="[
              'font-extrabold tabular-nums',
              lifeclassGradeTextClass(student.metrics.standing),
            ]"
          >
            {{ student.metrics.gradePercent === null ? '–' : `${student.metrics.gradePercent}%` }}
          </strong>
        </span>
      </span>
      <span v-if="reasons.length > 0" class="mt-1 block text-xs font-bold text-amber-300">
        Follow up: {{ reasons.join(', ') }}
      </span>
    </button>
    <div v-if="menuItems.length > 0" class="p-1.5">
      <AdminActionMenu
        :items="menuItems"
        :label="`More actions for ${student.fullName}`"
        size="md"
        @select="emit('action', $event)"
      />
    </div>
  </li>
</template>
