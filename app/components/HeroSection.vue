<script setup lang="ts">
import type { SiteSettingsMap, ServiceScheduleItem } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
  schedules: ServiceScheduleItem[]
}>()

const schedulesRef = computed(() => props.schedules)
const {
  statusLabel,
  serviceName,
  days,
  hours,
  minutes,
  seconds,
} = useNextServiceCountdown(schedulesRef)

const { offsetY } = useScrollParallax(0.16)
</script>

<template>
  <section
    id="home"
    class="nlc-grain relative flex min-h-[calc(100svh-37px)] flex-col justify-between overflow-hidden bg-noir text-white"
  >
    <!-- Parallax Photography Stage (Improved Background Visibility + Subtle Light Rays) -->
    <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <img
        :src="settings.heroImageUrl"
        alt=""
        :style="{ transform: `translate3d(0, ${offsetY}px, 0) scale(1.07)` }"
        class="h-full w-full object-cover object-center will-change-transform"
        fetchpriority="high"
      />
      <div class="nlc-hero-scrim absolute inset-0" />
      <div class="nlc-light-rays-dark absolute inset-0" />
    </div>

    <!-- Main Editorial Stage -->
    <div
      class="relative z-10 mx-auto flex w-full max-w-[1340px] flex-1 flex-col justify-between px-5 pb-10 pt-28 sm:px-8 sm:pb-12 sm:pt-32"
    >
      <!-- Upper Asymmetrical Editorial Lockup -->
      <div class="grid items-end gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <!-- Architectural Eyebrow Rule -->
          <div class="nlc-hero-reveal-3 flex items-center gap-3">
            <span class="h-[2px] w-8 bg-brand" aria-hidden="true" />
            <p class="nlc-eyebrow text-white/88">
              {{ settings.heroEyebrow }}
            </p>
          </div>

          <!-- Monumental Single-Typeface WELCOME HOME (Manrope 800, Staggered Masked Reveal) -->
          <h1 class="mt-5">
            <span class="nlc-mask block">
              <span class="nlc-hero-title nlc-hero-reveal-1 block text-white">
                {{ settings.heroTitlePrefix }}
              </span>
            </span>
            <span class="nlc-mask block">
              <span class="nlc-hero-title nlc-hero-reveal-2 block text-brand">
                {{ settings.heroTitleAccent }}
              </span>
            </span>
          </h1>
        </div>

        <!-- Asymmetrical Right Supporting Narrative & Rectangular CTAs -->
        <div class="nlc-hero-reveal-3 max-w-[460px] lg:ml-auto lg:pb-2">
          <p class="nlc-lead text-white/85">
            {{ settings.heroCopy }}
          </p>

          <div class="mt-7 flex flex-wrap items-center gap-3.5">
            <a href="#visit" class="nlc-btn nlc-btn-primary">
              <span>Plan Your Visit</span>
              <span class="nlc-arrow" aria-hidden="true">→</span>
            </a>

            <a href="#messages" class="nlc-btn nlc-btn-outline-light">
              <span>Watch a Message</span>
              <span class="nlc-arrow text-[0.7rem]" aria-hidden="true">▶</span>
            </a>
          </div>
        </div>
      </div>

      <!-- Custom Architectural Event-Information Countdown Component -->
      <div class="nlc-hero-reveal-4 mt-12">
        <div class="mb-3 h-[1px] w-full bg-white/15" aria-hidden="true" />

        <div
          class="grid items-stretch overflow-hidden rounded-[6px] border border-white/15 bg-[#090909]/78 backdrop-blur-xl lg:grid-cols-[1fr_auto]"
        >
          <!-- Left Event Identity Block -->
          <div class="flex flex-wrap items-center justify-between gap-4 border-b border-white/12 px-5 py-4 sm:px-7 lg:border-b-0 lg:border-r">
            <div class="flex items-center gap-4">
              <span class="h-10 w-[3px] bg-brand" aria-hidden="true" />
              <div>
                <div class="flex items-center gap-2">
                  <span class="nlc-live-dot h-2 w-2 rounded-full bg-live" aria-hidden="true" />
                  <span class="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-brand">
                    {{ statusLabel }}
                  </span>
                </div>
                <p class="mt-1 text-base font-extrabold tracking-tight text-white sm:text-lg">
                  {{ serviceName }}
                </p>
              </div>
            </div>

            <div class="hidden text-right text-xs font-semibold text-white/55 sm:block">
              <div class="uppercase tracking-[0.14em] text-white/80">Bustos, Bulacan</div>
              <div class="mt-0.5">Philippine Time · UTC+8</div>
            </div>
          </div>

          <!-- Right Precision Tabular Countdown Cells -->
          <div class="grid grid-cols-4 divide-x divide-white/12">
            <div class="px-4 py-3.5 sm:px-7 sm:py-4">
              <div class="text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-[2rem]">
                {{ days }}
              </div>
              <div class="mt-0.5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/50">
                Days
              </div>
            </div>
            <div class="px-4 py-3.5 sm:px-7 sm:py-4">
              <div class="text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-[2rem]">
                {{ hours }}
              </div>
              <div class="mt-0.5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/50">
                Hours
              </div>
            </div>
            <div class="px-4 py-3.5 sm:px-7 sm:py-4">
              <div class="text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-[2rem]">
                {{ minutes }}
              </div>
              <div class="mt-0.5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/50">
                Mins
              </div>
            </div>
            <div class="px-4 py-3.5 sm:px-7 sm:py-4">
              <div class="text-2xl font-extrabold tracking-tight text-brand tabular-nums sm:text-[2rem]">
                {{ seconds }}
              </div>
              <div class="mt-0.5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/50">
                Secs
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Thin Animated Orange Connecting Light-Rule at Hero Base -->
    <div class="relative z-20 h-[2px] w-full bg-white/10" aria-hidden="true">
      <div class="nlc-line-x is-visible h-full w-1/3 bg-brand" />
    </div>
  </section>
</template>
