<script setup lang="ts">
import LifeClassNavIcon from './LifeClassNavIcon.vue'

type MainTab = 'overview' | 'students' | 'attendance' | 'activities'

const props = defineProps<{
  activeTab: string
  moreOpen: boolean
}>()

const emit = defineEmits<{
  select: [tab: MainTab]
  more: []
}>()

const TABS: Array<{ id: MainTab; label: string }> = [
  { id: 'overview', label: 'Home' },
  { id: 'students', label: 'Students' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'activities', label: 'Workbooks' },
]

const inMore = computed(() => !TABS.some((t) => t.id === props.activeTab))

function itemClass(active: boolean): string {
  return [
    'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 border-t-2 text-[11px] cursor-pointer',
    'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
    active
      ? 'border-brand font-extrabold text-brand'
      : 'border-transparent font-bold text-white/65 hover:text-white',
  ].join(' ')
}
</script>

<template>
  <nav
    aria-label="LifeClass pages"
    class="fixed inset-x-0 bottom-0 z-20 border-t border-white/15 bg-[#111111] lg:hidden"
  >
    <div class="mx-auto flex h-[60px] max-w-xl">
      <button
        v-for="tab in TABS"
        :key="tab.id"
        type="button"
        :aria-current="activeTab === tab.id ? 'page' : undefined"
        :class="itemClass(activeTab === tab.id)"
        @click="emit('select', tab.id)"
      >
        <LifeClassNavIcon :name="tab.id" class="h-5 w-5" />
        {{ tab.label }}
      </button>
      <button
        type="button"
        aria-haspopup="true"
        :aria-expanded="moreOpen"
        :class="itemClass(inMore)"
        @click="emit('more')"
      >
        <LifeClassNavIcon name="more" class="h-5 w-5" />
        More
      </button>
    </div>
  </nav>
</template>
