<script setup lang="ts">
import type { SiteSettingsMap, ServiceScheduleItem } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
  schedules: ServiceScheduleItem[]
}>()

const scheduleItems = computed(() => props.schedules.filter((s) => s.showInSchedule))
</script>

<template>
  <section class="nlc-grain relative overflow-hidden bg-brand py-24 text-ink sm:py-32">
    <!-- Oversized Subtle Background Typography -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute -bottom-10 left-1/2 -translate-x-1/2 select-none whitespace-nowrap text-[clamp(8rem,22vw,20rem)] font-extrabold uppercase leading-none tracking-[-0.06em] text-ink/[0.06]"
    >
      GATHER
    </div>

    <div class="relative z-10 mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering -->
      <div class="nlc-reveal mb-10 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-ink">08</span>
        <span class="nlc-line-x h-[1px] w-16 bg-ink" aria-hidden="true" />
        <span class="nlc-eyebrow text-ink/75">{{ settings.scheduleEyebrow }}</span>
      </div>

      <div class="grid items-start gap-12 lg:grid-cols-[0.78fr_1.22fr] lg:gap-14">
        <!-- Left Poster Intro -->
        <div class="nlc-reveal lg:sticky lg:top-28">
          <h2 class="nlc-section-title text-ink">
            {{ settings.scheduleHeadline }}
          </h2>
          <p class="nlc-lead mt-5 max-w-[400px] text-ink/80">
            {{ settings.scheduleLead }}
          </p>

          <div class="mt-8 border-t border-ink/25 pt-5 text-xs font-bold uppercase tracking-[0.16em] text-ink/75">
            <div>15 Gen. Alejo G. Santos Hwy</div>
            <div class="mt-1">Bustos, 3007 Bulacan · Open To All</div>
          </div>
        </div>

        <!-- Event-Ticket-Inspired Service Passes -->
        <div class="nlc-reveal space-y-5">
          <article
            v-for="(item, idx) in scheduleItems"
            :key="item.id"
            class="group relative grid overflow-hidden rounded-[6px] bg-paper text-ink shadow-[0_18px_44px_rgba(17,17,17,0.14)] transition-transform duration-300 hover:-translate-y-0.5 sm:grid-cols-[1fr_220px]"
          >
            <!-- Semicircular Ticket Cutout Notches along Perforation Line (sm+) -->
            <span
              class="nlc-ticket-notch-top -top-[11px] right-[209px] z-20 hidden sm:block"
              aria-hidden="true"
            />
            <span
              class="nlc-ticket-notch-bottom -bottom-[11px] right-[209px] z-20 hidden sm:block"
              aria-hidden="true"
            />

            <!-- Left Main Ticket Body -->
            <div class="flex flex-col justify-between p-6 sm:p-7">
              <div class="flex items-center justify-between gap-4 text-[0.68rem] font-extrabold uppercase tracking-[0.18em] text-muted">
                <span>PASS № 0{{ idx + 1 }} · {{ item.dayLabel }}</span>
                <span class="text-brand">ADMIT ALL</span>
              </div>

              <div class="my-4">
                <h3 class="text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-[1.7rem]">
                  {{ item.title }}
                </h3>
                <p class="mt-1.5 text-[0.94rem] leading-relaxed text-muted">
                  {{ item.scheduleDescription }}
                </p>
              </div>

              <div class="flex items-center justify-between border-t border-ink/10 pt-3 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-ink/65">
                <span>New Light City · Bustos</span>
                <a href="#visit" class="text-ink underline-offset-4 hover:text-brand hover:underline">
                  Directions →
                </a>
              </div>
            </div>

            <!-- Right Perforated Ticket Stub -->
            <div
              :class="[
                'flex flex-col justify-between border-t-2 border-dashed p-6 sm:border-l-2 sm:border-t-0',
                idx === 0
                  ? 'border-ink/25 bg-ink text-white'
                  : 'border-ink/20 bg-cream text-ink',
              ]"
            >
              <div class="text-[0.66rem] font-extrabold uppercase tracking-[0.2em]" :class="idx === 0 ? 'text-brand' : 'text-muted'">
                Gathering Time
              </div>

              <div class="my-3">
                <div class="text-2xl font-extrabold leading-tight tracking-tight">
                  {{ item.scheduleRightLine1 }}
                </div>
                <div
                  class="text-2xl font-extrabold leading-tight tracking-tight"
                  :class="idx === 0 ? 'text-brand' : 'text-ink/80'"
                >
                  {{ item.scheduleRightLine2 }}
                </div>
              </div>

              <!-- Minimal Geometric Ticket Barcode Graphic -->
              <div class="flex items-end justify-between gap-3 pt-2">
                <div class="flex h-6 items-stretch gap-[2px]" aria-hidden="true">
                  <span
                    v-for="(w, bIdx) in [2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2]"
                    :key="bIdx"
                    :style="{ width: `${w}px` }"
                    :class="idx === 0 ? 'bg-white/35' : 'bg-ink/30'"
                  />
                </div>
                <span class="text-[0.64rem] font-extrabold uppercase tracking-[0.16em]" :class="idx === 0 ? 'text-white/55' : 'text-muted'">
                  FREE
                </span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>
