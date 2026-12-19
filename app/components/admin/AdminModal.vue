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
  if (props.size === 'sm') return 'sm:max-w-md'
  if (props.size === 'md') return 'sm:max-w-lg'
  if (props.size === 'xl') return 'sm:max-w-4xl'
  return 'sm:max-w-2xl'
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
    class="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(17,17,17,0.62)] backdrop-blur-[2px] sm:p-4"
    @click.self="emit('close')"
  >
    <div
      :class="[
        'flex h-dvh w-full flex-col overflow-hidden bg-[#111111] shadow-2xl sm:h-auto sm:max-h-[88vh] sm:rounded-[6px] sm:border sm:border-brand/45',
        sizeClass,
      ]"
    >
      <!-- Sticky Header -->
      <div class="flex shrink-0 items-start justify-between gap-4 border-b border-white/10 px-4 py-3 sm:px-6 sm:py-4">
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
            class="flex h-11 w-11 items-center justify-center rounded-[4px] border border-white/15 text-xs font-extrabold text-white/70 transition hover:border-brand hover:text-brand cursor-pointer sm:h-9 sm:w-9"
            @click="emit('close')"
          >
            ✕
          </button>
        </div>
      </div>

      <!-- Scrollable Body -->
      <div class="flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
        <slot />
      </div>

      <!-- Optional Sticky Footer -->
      <div
        v-if="$slots.footer"
        class="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-white/10 px-4 py-3 max-sm:[&>button]:min-h-11 max-sm:[&>button]:flex-1 sm:px-6 sm:py-4"
      >
        <slot name="footer" />
      </div>
    </div>
  </div>
</template>
