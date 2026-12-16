<script setup lang="ts">
import type { GalleryPhotoItem } from '../../shared/types/site'

const props = defineProps<{
  photos: GalleryPhotoItem[]
  activeIndex: number | null
}>()

const emit = defineEmits<{
  close: []
  navigate: [index: number]
}>()

const currentPhoto = computed(() => {
  if (props.activeIndex === null) return null
  return props.photos[props.activeIndex] || null
})

function prev() {
  if (props.activeIndex === null || props.photos.length === 0) return
  const nextIdx = (props.activeIndex - 1 + props.photos.length) % props.photos.length
  emit('navigate', nextIdx)
}

function next() {
  if (props.activeIndex === null || props.photos.length === 0) return
  const nextIdx = (props.activeIndex + 1) % props.photos.length
  emit('navigate', nextIdx)
}

function onKeydown(e: KeyboardEvent) {
  if (props.activeIndex === null) return
  if (e.key === 'Escape') emit('close')
  if (e.key === 'ArrowLeft') prev()
  if (e.key === 'ArrowRight') next()
}

watch(
  () => props.activeIndex,
  (val) => {
    if (import.meta.client) {
      document.body.classList.toggle('modal-open', val !== null)
    }
  },
)

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  if (import.meta.client) document.body.classList.remove('modal-open')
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
        v-if="currentPhoto && activeIndex !== null"
        role="dialog"
        aria-modal="true"
        aria-label="Gallery photo lightbox"
        class="fixed inset-0 z-50 flex flex-col justify-between bg-[#070707]/96 p-5 text-white backdrop-blur-xl sm:p-8"
        @click.self="emit('close')"
      >
        <!-- Top Bar -->
        <div class="mx-auto flex w-full max-w-[1340px] items-center justify-between border-b border-white/10 pb-4">
          <div class="flex items-center gap-3.5">
            <span class="bg-brand px-2.5 py-1 text-[0.7rem] font-extrabold uppercase tracking-[0.18em] text-ink">
              0{{ activeIndex + 1 }} / 0{{ photos.length }}
            </span>
            <span class="text-sm font-bold text-white/85">{{ currentPhoto.caption }}</span>
          </div>

          <button
            type="button"
            aria-label="Close lightbox"
            class="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-white/18 text-xl text-white transition hover:border-brand hover:bg-brand hover:text-ink cursor-pointer"
            @click="emit('close')"
          >
            &times;
          </button>
        </div>

        <!-- Center Stage -->
        <div class="relative mx-auto my-4 flex w-full max-w-[1100px] flex-1 items-center justify-center">
          <button
            type="button"
            aria-label="Previous photo"
            class="absolute left-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-white/20 bg-black/65 text-base font-bold text-white backdrop-blur-md transition hover:border-brand hover:bg-brand hover:text-ink cursor-pointer"
            @click="prev"
          >
            ←
          </button>

          <img
            :src="currentPhoto.imageUrl"
            :alt="currentPhoto.imageAlt"
            class="max-h-[72vh] max-w-[85%] rounded-[4px] border border-white/12 object-contain shadow-2xl"
          />

          <button
            type="button"
            aria-label="Next photo"
            class="absolute right-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-white/20 bg-black/65 text-base font-bold text-white backdrop-blur-md transition hover:border-brand hover:bg-brand hover:text-ink cursor-pointer"
            @click="next"
          >
            →
          </button>
        </div>

        <!-- Bottom Caption -->
        <div class="mx-auto flex w-full max-w-[1340px] items-center justify-between border-t border-white/10 pt-4 text-xs">
          <p class="text-base font-extrabold tracking-tight text-white">{{ currentPhoto.caption }}</p>
          <p class="hidden font-semibold uppercase tracking-[0.14em] text-white/45 sm:block">
            ← / → Navigate · Esc Close
          </p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
