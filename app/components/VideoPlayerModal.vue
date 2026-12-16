<script setup lang="ts">
import type { MessageItem } from '../../shared/types/site'

const props = defineProps<{
  message: MessageItem | null
}>()

const emit = defineEmits<{
  close: []
}>()

const isDirectVideo = computed(() => {
  const url = props.message?.videoEmbedUrl || ''
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url)
})

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.message) {
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="message && message.videoEmbedUrl"
      role="dialog"
      aria-modal="true"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-5 backdrop-blur-md"
      @click.self="emit('close')"
    >
      <div class="relative w-full max-w-[920px] overflow-hidden rounded-[6px] border border-white/15 bg-ink text-white shadow-2xl">
        <div class="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <p class="text-[0.68rem] font-extrabold uppercase tracking-[0.18em] text-brand">
              {{ message.category }}
            </p>
            <h3 class="text-lg font-extrabold tracking-tight text-white">
              {{ message.title }}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close video player"
            class="inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/18 text-xl text-white transition hover:border-brand hover:bg-brand hover:text-ink cursor-pointer"
            @click="emit('close')"
          >
            &times;
          </button>
        </div>

        <div class="aspect-video w-full bg-black">
          <video
            v-if="isDirectVideo"
            :src="message.videoEmbedUrl"
            controls
            autoplay
            class="h-full w-full"
          />
          <iframe
            v-else
            :src="message.videoEmbedUrl"
            :title="message.title"
            class="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>
