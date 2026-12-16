<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    open: boolean
    eyebrow?: string
    title: string
    subtitle?: string
    size?: 'sm' | 'md' | 'lg' | 'xl'
  }>(),
  {
    eyebrow: '',
    subtitle: '',
    size: 'lg',
  },
)

const emit = defineEmits<{
  close: []
}>()

const { state: confirmState } = useConfirmDialog()

const sizeClass = computed(() => {
  if (props.size === 'sm') return 'max-w-md'
  if (props.size === 'md') return 'max-w-lg'
  if (props.size === 'xl') return 'max-w-4xl'
  return 'max-w-2xl'
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open && !confirmState.value.open) {
    emit('close')
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div
    v-if="open"
    role="dialog"
    aria-modal="true"
    class="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(17,17,17,0.62)] p-4 backdrop-blur-[2px]"
    @click.self="emit('close')"
  >
    <div
      :class="[
        'flex max-h-[88vh] w-full flex-col overflow-hidden rounded-[6px] border border-brand/45 bg-[#111111] shadow-2xl',
        sizeClass,
      ]"
    >
      <!-- Sticky Header -->
      <div class="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
        <div class="min-w-0">
          <div v-if="eyebrow || $slots.badges" class="flex flex-wrap items-center gap-2">
            <span
              v-if="eyebrow"
              class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand"
            >
              {{ eyebrow }}
            </span>
            <slot name="badges" />
          </div>
          <h2 class="mt-0.5 text-lg font-extrabold tracking-tight text-white">
            {{ title }}
          </h2>
          <p v-if="subtitle" class="mt-0.5 text-xs text-white/55">
            {{ subtitle }}
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <slot name="header-actions" />
          <button
            type="button"
            aria-label="Close modal"
            class="rounded-[4px] border border-white/15 px-2.5 py-1.5 text-xs font-extrabold text-white/70 transition hover:border-brand hover:text-brand cursor-pointer"
            @click="emit('close')"
          >
            ✕
          </button>
        </div>
      </div>

      <!-- Scrollable Body -->
      <div class="flex-1 overflow-y-auto px-6 py-5">
        <slot />
      </div>

      <!-- Optional Sticky Footer -->
      <div
        v-if="$slots.footer"
        class="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-white/10 px-6 py-4"
      >
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>
