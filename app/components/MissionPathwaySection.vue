<script setup lang="ts">
import type { SiteSettingsMap, PathwayStepItem } from '../../shared/types/site'

defineProps<{
  settings: SiteSettingsMap
  pathway: PathwayStepItem[]
}>()

const activeIdx = ref(0)

// Dynamic photography mapped to each step of the Discipleship Pathway
const STEP_IMAGES = [
  '/images/hero-bg.jpg',
  '/images/community-leaders.avif',
  '/images/school-of-leaders.jpeg',
  '/images/outreach.jpg',
  '/images/worship-pastor-gideon.avif',
]

function stepImage(idx: number): string {
  return STEP_IMAGES[idx % STEP_IMAGES.length] || '/images/hero-bg.jpg'
}
</script>

<template>
  <section id="about" class="nlc-grain nlc-light-rays-light relative overflow-hidden bg-cream py-24 text-ink sm:py-32">
    <!-- Oversized Subtle Background Typography -->
    <div
      aria-hidden="true"
      class="nlc-watermark-dark pointer-events-none absolute -right-8 top-10 hidden select-none text-[clamp(7rem,16vw,15rem)] font-extrabold uppercase leading-none tracking-[-0.06em] lg:block"
    >
      LIGHT
    </div>

    <div class="relative z-10 mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">02</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-muted">{{ settings.missionEyebrow }}</span>
      </div>

      <!-- Varied Editorial Headline Composition (Orange Graphic Block Highlight, Zero Italics) -->
      <div class="nlc-reveal grid items-end gap-10 lg:grid-cols-[1.22fr_0.78fr] lg:gap-14">
        <h2 class="nlc-mission-title text-ink">
          {{ settings.missionHeadlinePrefix }}
          <span class="mx-1 inline-block bg-brand px-3 py-0.5 text-ink">
            {{ settings.missionHeadlineAccent }}
          </span>
          {{ settings.missionHeadlineSuffix }}
        </h2>

        <div class="nlc-lead space-y-5 border-t border-ink/15 pt-6 text-muted lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <p>{{ settings.missionLead1 }}</p>
          <p class="font-semibold text-ink">{{ settings.missionLead2 }}</p>
        </div>
      </div>

      <!-- Desktop Expandable Panels with Larger Typography, Geometric Icons & Dynamic Imagery -->
      <div class="nlc-reveal mt-16 hidden h-[440px] gap-2.5 lg:flex">
        <button
          v-for="(step, idx) in pathway"
          :key="step.id"
          type="button"
          :class="[
            'group relative flex overflow-hidden rounded-[6px] border text-left transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer',
            activeIdx === idx
              ? 'flex-[3.2] border-ink bg-ink text-white shadow-[0_24px_60px_rgba(17,17,17,0.18)]'
              : 'flex-[0.68] border-ink/16 bg-paper text-ink hover:border-brand hover:bg-white',
          ]"
          @mouseenter="activeIdx = idx"
          @focus="activeIdx = idx"
          @click="activeIdx = idx"
        >
          <!-- Dynamic Cropped Photography Inside Active Obsidian Panel -->
          <template v-if="activeIdx === idx">
            <img
              :src="stepImage(idx)"
              :alt="step.title"
              loading="lazy"
              class="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-32 transition duration-700"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#090909]/95 via-[#090909]/78 to-[#090909]/35"
              aria-hidden="true"
            />
            <div class="pointer-events-none absolute left-0 right-0 top-0 h-[3px] bg-brand" aria-hidden="true" />
          </template>

          <!-- Expanded Panel Content -->
          <div
            v-if="activeIdx === idx"
            class="relative z-10 flex h-full w-full flex-col justify-between p-9"
          >
            <div class="flex items-start justify-between">
              <!-- Minimal Meaningful Geometric Graphic per Step -->
              <div class="flex items-center gap-3.5">
                <span class="inline-flex h-11 w-11 items-center justify-center rounded-[4px] border border-brand/50 bg-brand/12 text-brand">
                  <!-- 01 Discover: Light Sunburst -->
                  <svg v-if="idx === 0" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.2 2.2M16.9 16.9l2.2 2.2M19.1 4.9l-2.2 2.2M7.1 16.9l-2.2 2.2" />
                  </svg>
                  <!-- 02 Belong: Interlocking Community Rings -->
                  <svg v-else-if="idx === 1" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
                    <circle cx="9" cy="12" r="5" />
                    <circle cx="15" cy="12" r="5" />
                  </svg>
                  <!-- 03 Grow: Ascending Architectural Steps -->
                  <svg v-else-if="idx === 2" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
                    <path d="M4 20h4v-5H4v5zM10 20h4V10h-4v10zM16 20h4V4h-4v16z" />
                  </svg>
                  <!-- 04 Serve: Geometric Diamond / Cornerstone -->
                  <svg v-else-if="idx === 3" viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
                    <path d="M12 3l9 9-9 9-9-9 9-9z" />
                    <path d="M12 8v8M8 12h8" />
                  </svg>
                  <!-- 05 Lead: Guiding Compass Beacon -->
                  <svg v-else viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8">
                    <circle cx="12" cy="12" r="9" />
                    <polygon points="15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5 15.5 8.5" />
                  </svg>
                </span>
                <span class="text-xs font-bold uppercase tracking-[0.2em] text-white/65">
                  Step {{ step.stepNumber }} / 05
                </span>
              </div>

              <span class="text-6xl font-extrabold leading-none tracking-[-0.06em] text-brand">
                {{ step.stepNumber }}
              </span>
            </div>

            <div class="max-w-[460px]">
              <h3 class="text-4xl font-extrabold tracking-[-0.04em] text-white xl:text-5xl">
                {{ step.title }}
              </h3>
              <p class="mt-4 text-lg leading-relaxed text-white/80">
                {{ step.description }}
              </p>
            </div>

            <div class="flex items-center justify-between border-t border-white/15 pt-4 text-[0.72rem] font-bold uppercase tracking-[0.18em] text-white/55">
              <span>Discipleship Pathway</span>
              <span class="text-brand">New Light City</span>
            </div>
          </div>

          <!-- Collapsed Editorial Spine -->
          <div
            v-else
            class="relative z-10 flex h-full w-full flex-col items-center justify-between px-3 py-6"
          >
            <span class="text-xs font-extrabold tracking-[0.18em] text-brand">
              {{ step.stepNumber }}
            </span>

            <span
              class="whitespace-nowrap text-xl font-extrabold tracking-[-0.03em] text-ink transition-colors group-hover:text-brand [writing-mode:vertical-rl] rotate-180"
            >
              {{ step.title }}
            </span>

            <span class="text-xs font-bold text-ink/35 transition-colors group-hover:text-brand">+</span>
          </div>
        </button>
      </div>

      <!-- Tablet & Mobile Clean Architectural Cards with Cropped Photo Strip -->
      <div class="mt-12 grid gap-5 sm:grid-cols-2 lg:hidden">
        <article
          v-for="(step, idx) in pathway"
          :key="step.id"
          class="overflow-hidden rounded-[6px] border border-ink/14 bg-paper"
        >
          <div class="relative h-32 w-full overflow-hidden bg-ink">
            <img
              :src="stepImage(idx)"
              :alt="step.title"
              loading="lazy"
              class="h-full w-full object-cover opacity-75"
            />
            <span class="absolute left-4 top-4 bg-brand px-2.5 py-1 text-xs font-extrabold tracking-[0.16em] text-ink">
              {{ step.stepNumber }}
            </span>
          </div>
          <div class="p-6">
            <h3 class="text-2xl font-extrabold tracking-tight text-ink">
              {{ step.title }}
            </h3>
            <p class="mt-2 text-[0.95rem] leading-relaxed text-muted">
              {{ step.description }}
            </p>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
