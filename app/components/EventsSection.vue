<script setup lang="ts">
import type { SiteSettingsMap, ServiceScheduleItem } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
  schedules: ServiceScheduleItem[]
}>()

const eventItems = computed(() => props.schedules.filter((s) => s.showInEvents))

const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const
function dayCode(dayOfWeek: number): string {
  return DAY_CODES[dayOfWeek] || 'DAY'
}
</script>

<template>
  <section id="events" class="nlc-grain bg-paper py-24 text-ink sm:py-32">
    <div class="mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">05</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-muted">{{ settings.eventsEyebrow }}</span>
      </div>

      <!-- Clean Solid Manrope Heading -->
      <div class="nlc-reveal flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <h2 class="nlc-section-title max-w-[740px] text-ink">
          {{ settings.eventsHeadline }}
        </h2>

        <a
          :href="settings.facebookUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="nlc-btn nlc-btn-outline-dark shrink-0"
        >
          <span>See Current Updates</span>
          <span class="nlc-arrow nlc-arrow-diag" aria-hidden="true">↗</span>
        </a>
      </div>

      <!-- Refined Swiss Broadsheet Timetable -->
      <div class="nlc-reveal mt-14 divide-y divide-ink/15 border-y border-ink/15">
        <article
          v-for="item in eventItems"
          :key="item.id"
          class="group relative grid grid-cols-1 items-center gap-5 px-4 py-8 transition-colors duration-300 hover:bg-ink hover:text-white sm:px-6 md:grid-cols-[170px_1fr_auto] md:gap-8"
        >
          <span
            class="absolute bottom-0 left-0 top-0 w-[3px] origin-top scale-y-0 bg-brand transition-transform duration-300 group-hover:scale-y-100"
            aria-hidden="true"
          />

          <div class="flex items-center gap-4 md:flex-col md:items-start md:gap-1.5">
            <span
              class="inline-flex border border-ink/20 px-2.5 py-1 text-lg font-extrabold tracking-[0.06em] text-ink transition-colors group-hover:border-brand group-hover:bg-brand group-hover:text-ink"
            >
              {{ dayCode(item.dayOfWeek) }}
            </span>
            <span class="text-[0.72rem] font-bold uppercase tracking-[0.16em] text-muted transition-colors group-hover:text-white/60">
              {{ item.dayLabel }}
            </span>
          </div>

          <div>
            <h3 class="text-2xl font-extrabold tracking-[-0.03em] text-ink transition-colors group-hover:text-white sm:text-3xl">
              {{ item.title }}
            </h3>
            <p class="mt-1.5 max-w-[560px] text-[0.96rem] leading-relaxed text-muted transition-colors group-hover:text-white/70">
              {{ item.eventDescription }}
            </p>
          </div>

          <div>
            <a href="#visit" class="nlc-btn nlc-btn-primary nlc-btn-sm">
              <span>{{ item.eventPillText }}</span>
              <span class="nlc-arrow" aria-hidden="true">→</span>
            </a>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
