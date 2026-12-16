<script setup lang="ts">
import type { SiteSettingsMap } from '../../shared/types/site'

defineProps<{
  settings: SiteSettingsMap
}>()
</script>

<template>
  <div class="fixed bottom-5 right-4 z-30 hidden flex-col gap-1.5 sm:flex">
    <a
      :href="settings.googleMapsShareUrl"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Get directions"
      title="Get directions"
      class="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-white/16 bg-ink/90 text-sm font-bold text-white shadow-md backdrop-blur-md transition hover:border-brand hover:bg-brand hover:text-ink"
    >
      ⌖
    </a>
    <a
      :href="settings.facebookUrl"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open Facebook"
      title="Open Facebook"
      class="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-white/16 bg-ink/90 text-xs font-extrabold text-white shadow-md backdrop-blur-md transition hover:border-brand hover:bg-brand hover:text-ink"
    >
      f
    </a>
    <a
      href="#connect"
      aria-label="Send prayer request"
      title="Send prayer request"
      class="inline-flex h-10 w-10 items-center justify-center rounded-[4px] bg-brand text-sm font-bold text-ink shadow-md transition hover:bg-white hover:text-ink"
    >
      ♥
    </a>
  </div>
</template>
