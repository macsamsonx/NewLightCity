<script setup lang="ts">
const { state, resolveConfirm } = useConfirmDialog()

const acknowledged = ref(false)

const opts = computed(() => state.value.options)
const tone = computed(() => opts.value?.tone || 'danger')
const canConfirm = computed(() => {
  if (!opts.value?.requireAckText) return true
  return acknowledged.value
})

watch(
  () => state.value.open,
  (isOpen) => {
    if (isOpen) acknowledged.value = false
  },
)

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && state.value.open) {
    resolveConfirm(false)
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
    v-if="state.open && opts"
    role="dialog"
    aria-modal="true"
    aria-labelledby="admin-confirm-modal-title"
    class="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(17,17,17,0.62)] p-4 backdrop-blur-[2px]"
    @click.self="resolveConfirm(false)"
  >
    <div
      :class="[
        'max-h-full w-full max-w-md overflow-y-auto rounded-[6px] border bg-[#111111] p-5 shadow-2xl sm:p-6',
        tone === 'danger'
          ? 'border-red-500/45'
          : tone === 'warning'
            ? 'border-amber-500/45'
            : 'border-brand/45',
      ]"
    >
      <!-- Header -->
      <div class="flex items-start justify-between gap-4">
        <div class="flex items-start gap-3">
          <div
            :class="[
              'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border',
              tone === 'danger'
                ? 'border-red-500/45 bg-red-500/15 text-red-300'
                : tone === 'warning'
                  ? 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                  : 'border-brand/45 bg-brand/15 text-brand',
            ]"
            aria-hidden="true"
          >
            <!-- Trash / Danger icon -->
            <svg
              v-if="tone === 'danger'"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4.5 w-4.5"
            >
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              <line x1="10" x2="10" y1="11" y2="17" />
              <line x1="14" x2="14" y1="11" y2="17" />
            </svg>
            <!-- Warning triangle icon -->
            <svg
              v-else
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="h-4.5 w-4.5"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>

          <div>
            <p
              :class="[
                'text-[11px] font-extrabold uppercase tracking-[0.18em]',
                tone === 'danger'
                  ? 'text-red-300'
                  : tone === 'warning'
                    ? 'text-amber-300'
                    : 'text-brand',
              ]"
            >
              {{ opts.eyebrow || (tone === 'danger' ? 'Permanent Action' : 'Confirmation Required') }}
            </p>
            <h2
              id="admin-confirm-modal-title"
              class="mt-1 text-lg font-extrabold tracking-tight text-white"
            >
              {{ opts.title }}
            </h2>
          </div>
        </div>

        <button
          type="button"
          aria-label="Close modal"
          class="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] text-xs font-bold text-white/55 hover:text-white cursor-pointer"
          @click="resolveConfirm(false)"
        >
          ✕
        </button>
      </div>

      <!-- Target Item Card -->
      <div
        v-if="opts.itemLabel"
        class="mt-4 rounded-[4px] border border-white/10 bg-black/40 p-3.5"
      >
        <p class="text-xs font-extrabold text-white">{{ opts.itemLabel }}</p>
        <p v-if="opts.itemMeta" class="mt-0.5 text-[11px] text-white/55">{{ opts.itemMeta }}</p>
      </div>

      <!-- Description / Impact Warning -->
      <p class="mt-4 text-sm leading-relaxed text-white/75">
        {{ opts.description }}
      </p>

      <!-- Optional Required Acknowledgment Checkbox -->
      <label
        v-if="opts.requireAckText"
        class="mt-4 flex cursor-pointer items-start gap-2.5 rounded-[4px] border border-red-500/40 bg-red-500/10 p-3 text-xs font-bold text-red-300"
      >
        <input
          v-model="acknowledged"
          type="checkbox"
          class="h-5 w-5 shrink-0 accent-red-600"
        />
        <span>{{ opts.requireAckText }}</span>
      </label>

      <!-- Actions -->
      <div class="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-white/10 pt-4 max-sm:[&>button]:min-h-11 max-sm:[&>button]:flex-1">
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 transition hover:border-white/25 hover:text-white cursor-pointer"
          @click="resolveConfirm(false)"
        >
          {{ opts.cancelLabel || 'Cancel' }}
        </button>
        <button
          type="button"
          :disabled="!canConfirm"
          :class="[
            'rounded-[4px] px-5 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] transition disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer',
            tone === 'danger'
              ? 'nlc-admin-btn-danger'
              : 'bg-brand text-ink hover:bg-brand-hover',
          ]"
          @click="resolveConfirm(true)"
        >
          {{ opts.confirmLabel || 'Confirm' }}
        </button>
      </div>
    </div>
  </div>
</template>
