<script setup lang="ts">
import type { VisitFaqItem } from '../../shared/types/site'

const props = defineProps<{
  faq: VisitFaqItem | null
}>()

const emit = defineEmits<{
  close: []
}>()

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.faq) {
    emit('close')
  }
}

watch(
  () => props.faq,
  (val) => {
    if (import.meta.client) {
      document.body.classList.toggle('modal-open', Boolean(val))
    }
  },
)

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  if (import.meta.client) {
    document.body.classList.remove('modal-open')
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="faq"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="`faq-modal-title-${faq.id}`"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-5 backdrop-blur-md"
        @click.self="emit('close')"
      >
        <div
          class="relative w-full max-w-[540px] overflow-hidden rounded-[6px] border border-ink/12 bg-paper p-8 text-ink shadow-2xl sm:p-10"
        >
          <div class="absolute left-0 right-0 top-0 h-[3px] bg-brand" aria-hidden="true" />

          <button
            type="button"
            aria-label="Close"
            class="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-ink/15 text-xl leading-none text-ink transition hover:border-ink hover:bg-ink hover:text-white cursor-pointer"
            @click="emit('close')"
          >
            &times;
          </button>

          <p class="nlc-eyebrow text-brand">
            {{ faq.modalEyebrow }}
          </p>
          <h3
            :id="`faq-modal-title-${faq.id}`"
            class="mt-3 text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-4xl"
          >
            {{ faq.modalTitle }}
          </h3>
          <p class="mt-4 text-[1rem] leading-[1.7] text-muted">
            {{ faq.modalBody }}
          </p>

          <div class="mt-8">
            <a
              href="#visit"
              class="nlc-btn nlc-btn-primary-darkhover"
              @click="emit('close')"
            >
              <span>Plan Your Visit</span>
              <span class="nlc-arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
