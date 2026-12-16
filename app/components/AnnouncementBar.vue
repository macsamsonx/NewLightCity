<script setup lang="ts">
import type { SiteSettingsMap } from '../../shared/types/site'

defineProps<{
  settings: SiteSettingsMap
}>()
</script>

<template>
  <div class="relative z-50 border-b border-white/10 bg-footer text-white/85">
    <div
      class="mx-auto flex max-w-[1340px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-2.5 text-[0.72rem] font-semibold tracking-[0.06em] sm:px-8"
    >
      <div class="flex items-center gap-2.5">
        <span class="h-1.5 w-1.5 bg-brand" aria-hidden="true" />
        <span class="uppercase tracking-[0.14em] text-white/92">{{ settings.announcementText }}</span>
      </div>

      <div class="flex items-center gap-3 text-white/72">
        <a :href="settings.phoneHref" class="transition hover:text-brand">
          {{ settings.phoneDisplay }}
        </a>
        <span class="h-3 w-[1px] bg-white/20" aria-hidden="true" />
        <a :href="`mailto:${settings.email}`" class="transition hover:text-brand">
          {{ settings.email }}
        </a>
      </div>
    </div>
  </div>
</template>
