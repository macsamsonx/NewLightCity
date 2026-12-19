<script lang="ts">
export interface LifeClassStripItem {
  id: number
  label: string
  detail: string
  detailClass?: string
}
</script>

<script setup lang="ts">
const props = defineProps<{
  items: LifeClassStripItem[]
  selectedId: number | null
  label: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  select: [id: number]
}>()

const stripEl = ref<HTMLElement | null>(null)

async function scrollToSelected() {
  await nextTick()
  const strip = stripEl.value
  const chip = strip?.querySelector<HTMLElement>('[aria-current="true"]')
  if (!strip || !chip) return
  strip.scrollLeft = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2
}

onMounted(scrollToSelected)
watch(() => [props.selectedId, props.items.length], scrollToSelected)
</script>

<template>
  <div class="lc-pin -mx-1 -mt-2 h-[var(--lc-strip-h)] px-1 pt-2">
    <div
      ref="stripEl"
      role="group"
      :aria-label="label"
      class="relative flex gap-1.5 overflow-x-auto pb-2 [scrollbar-width:thin]"
    >
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        :disabled="disabled"
        :aria-current="item.id === selectedId ? 'true' : undefined"
        :class="[
          'min-h-14 min-w-[90px] flex-1 rounded-[5px] border px-2 py-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
          item.id === selectedId
            ? 'border-brand bg-[#1a140c]'
            : 'border-white/10 bg-[#111111] hover:border-white/25',
        ]"
        @click="emit('select', item.id)"
      >
        <span
          :class="[
            'block text-xs font-extrabold',
            item.id === selectedId ? 'text-brand' : 'text-white',
          ]"
        >
          {{ item.label }}
        </span>
        <span
          :class="[
            'mt-0.5 block whitespace-nowrap text-[11px] font-semibold tabular-nums',
            item.detailClass || 'text-white/65',
          ]"
        >
          {{ item.detail }}
        </span>
      </button>
    </div>
  </div>
</template>
