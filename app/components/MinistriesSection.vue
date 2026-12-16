<script setup lang="ts">
import type { SiteSettingsMap, MinistryItem } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
  ministries: MinistryItem[]
}>()

const emit = defineEmits<{
  joinMinistry: [ministryTitle?: string]
}>()

const activeIdx = ref(0)
const activeMinistry = computed(() => props.ministries[activeIdx.value] || props.ministries[0])
</script>

<template>
  <section id="ministries" class="nlc-grain bg-paper py-24 text-ink sm:py-32">
    <div class="mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">03</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-muted">{{ settings.ministriesEyebrow }}</span>
      </div>

      <!-- Asymmetrical Editorial Heading (Solid Manrope 800, Deliberate Offset Alignment) -->
      <div class="nlc-reveal flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <h2 class="nlc-section-title max-w-[780px] text-ink">
          <span class="block">There is a place</span>
          <span class="block lg:pl-16">for every generation.</span>
        </h2>

        <button
          type="button"
          class="nlc-btn nlc-btn-dark shrink-0"
          @click="emit('joinMinistry')"
        >
          <span>Join a Ministry</span>
          <span class="nlc-arrow" aria-hidden="true">→</span>
        </button>
      </div>

      <!-- Expressive Asymmetric Image-and-List Composition -->
      <div class="nlc-reveal mt-16 grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <!-- Left Sticky Architectural Cropped Photo Stage -->
        <div class="hidden lg:sticky lg:top-24 lg:block">
          <div
            v-if="activeMinistry"
            class="nlc-img-reveal relative aspect-[4/4.7] overflow-hidden rounded-[6px] bg-ink"
          >
            <img
              v-for="(m, idx) in ministries"
              :key="m.id"
              :src="m.imageUrl"
              :alt="m.imageAlt"
              loading="lazy"
              :class="[
                'absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out',
                activeIdx === idx ? 'scale-100 opacity-100' : 'scale-105 opacity-0',
              ]"
            />

            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090909]/92 via-[#090909]/25 to-transparent"
            />

            <!-- Architectural Corner Crosshair Index -->
            <div class="absolute left-6 right-6 top-6 z-10 flex items-center justify-between text-xs font-bold uppercase tracking-[0.18em] text-white">
              <span class="bg-ink/80 px-3 py-1.5 backdrop-blur-sm">
                0{{ activeIdx + 1 }} / 0{{ ministries.length }}
              </span>
              <span class="h-[2px] w-10 bg-brand" aria-hidden="true" />
            </div>

            <!-- Lower Editorial Overlay -->
            <div class="relative z-10 flex h-full flex-col justify-end p-8 text-white">
              <p class="text-xs font-bold uppercase tracking-[0.2em] text-brand">
                Featured Ministry
              </p>
              <h3 class="mt-2 text-3xl font-extrabold tracking-tight text-white">
                {{ activeMinistry.title }}
              </h3>
              <p class="mt-2.5 max-w-[380px] text-[0.95rem] leading-relaxed text-white/78">
                {{ activeMinistry.description }}
              </p>
              <div class="mt-6">
                <button
                  type="button"
                  class="nlc-btn nlc-btn-primary nlc-btn-sm"
                  @click="emit('joinMinistry', activeMinistry.title)"
                >
                  <span>Serve in {{ activeMinistry.title }}</span>
                  <span class="nlc-arrow" aria-hidden="true">→</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Interactive Editorial Index List -->
        <div class="divide-y divide-ink/15 border-y border-ink/15">
          <article
            v-for="(ministry, idx) in ministries"
            :key="ministry.id"
            role="button"
            tabindex="0"
            class="group relative py-7 transition-all duration-300 cursor-pointer"
            :class="activeIdx === idx ? 'lg:pl-5' : ''"
            @mouseenter="activeIdx = idx"
            @focus="activeIdx = idx"
            @click="emit('joinMinistry', ministry.title)"
            @keydown.enter.prevent="emit('joinMinistry', ministry.title)"
            @keydown.space.prevent="emit('joinMinistry', ministry.title)"
          >
            <!-- Thin Orange Active Indicator Rule -->
            <span
              :class="[
                'absolute bottom-0 left-0 top-0 hidden w-[3px] bg-brand transition-transform duration-300 origin-top lg:block',
                activeIdx === idx ? 'scale-y-100' : 'scale-y-0',
              ]"
              aria-hidden="true"
            />

            <div class="flex items-start justify-between gap-4">
              <div class="flex items-start gap-5">
                <span
                  :class="[
                    'mt-1.5 text-xs font-extrabold tracking-[0.18em] transition-colors',
                    activeIdx === idx ? 'text-brand' : 'text-ink/35',
                  ]"
                >
                  0{{ idx + 1 }}
                </span>

                <div>
                  <h3
                    :class="[
                      'text-2xl font-extrabold tracking-[-0.03em] transition-colors duration-200 sm:text-3xl xl:text-[2.25rem]',
                      activeIdx === idx ? 'text-ink' : 'text-ink/75 group-hover:text-ink',
                    ]"
                  >
                    {{ ministry.title }}
                  </h3>
                  <p class="mt-2 max-w-[460px] text-[0.95rem] leading-relaxed text-muted">
                    {{ ministry.description }}
                  </p>
                </div>
              </div>

              <span
                :class="[
                  'mt-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border text-sm font-bold transition-all duration-300',
                  activeIdx === idx
                    ? 'border-ink bg-ink text-brand translate-x-1'
                    : 'border-ink/18 text-ink/55 group-hover:border-brand group-hover:bg-brand group-hover:text-ink',
                ]"
                aria-hidden="true"
              >
                →
              </span>
            </div>

            <!-- Mobile Cropped Preview -->
            <div class="mt-5 overflow-hidden rounded-[4px] lg:hidden">
              <img
                :src="ministry.imageUrl"
                :alt="ministry.imageAlt"
                loading="lazy"
                class="aspect-[16/10] w-full object-cover"
              />
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>
