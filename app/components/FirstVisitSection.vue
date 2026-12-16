<script setup lang="ts">
import type { SiteSettingsMap, VisitFaqItem } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
  faqs: VisitFaqItem[]
}>()

const emit = defineEmits<{
  selectFaq: [faq: VisitFaqItem]
}>()

const expandedId = ref<number | null>(null)

watch(
  () => props.faqs,
  (list) => {
    if (expandedId.value === null && list.length > 0) {
      expandedId.value = list[0]?.id ?? null
    }
  },
  { immediate: true },
)

function toggleFaq(id: number) {
  expandedId.value = expandedId.value === id ? null : id
}
</script>

<template>
  <section class="nlc-grain relative bg-ink py-24 text-white sm:py-32">
    <!-- Thin Vertical Animated Orange Connecting Beam from Hero -->
    <div
      class="nlc-line-y pointer-events-none absolute left-8 top-0 hidden h-20 w-[2px] bg-brand lg:block"
      aria-hidden="true"
    />

    <div class="mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Animated Orange Hairline -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">01</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-white/55">{{ settings.firstVisitEyebrow }}</span>
      </div>

      <div class="grid items-start gap-12 lg:grid-cols-[0.88fr_1.12fr] lg:gap-16">
        <!-- Left Sticky Intro Column -->
        <div class="nlc-reveal lg:sticky lg:top-28">
          <h2 class="nlc-section-title text-white">
            <span class="nlc-mask block">
              <span class="nlc-mask-item">{{ settings.firstVisitHeadline }}</span>
            </span>
          </h2>

          <p class="nlc-lead mt-6 max-w-[440px] text-white/65">
            {{ settings.firstVisitLead }}
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-5">
            <a href="#visit" class="nlc-btn nlc-btn-primary">
              <span>Plan Your Visit</span>
              <span class="nlc-arrow" aria-hidden="true">→</span>
            </a>
          </div>

          <!-- Architectural Watermark Index -->
          <div
            class="nlc-watermark-light mt-14 hidden select-none text-[7rem] font-extrabold leading-none tracking-[-0.06em] lg:block"
            aria-hidden="true"
          >
            01—03
          </div>
        </div>

        <!-- Right Smooth CSS-Grid Accordion -->
        <div class="nlc-reveal divide-y divide-white/12 border-y border-white/12">
          <article
            v-for="faq in faqs"
            :key="faq.id"
            class="relative transition-colors duration-300"
            :class="expandedId === faq.id ? 'bg-white/[0.03]' : 'hover:bg-white/[0.015]'"
          >
            <!-- Active Left Orange Indicator Rule -->
            <span
              :class="[
                'absolute bottom-0 left-0 top-0 w-[2px] bg-brand transition-transform duration-400 origin-top',
                expandedId === faq.id ? 'scale-y-100' : 'scale-y-0',
              ]"
              aria-hidden="true"
            />

            <button
              type="button"
              :aria-expanded="expandedId === faq.id"
              class="flex w-full items-start justify-between gap-6 px-5 py-7 text-left sm:px-7 sm:py-8 cursor-pointer"
              @click="toggleFaq(faq.id)"
            >
              <div class="flex items-start gap-5">
                <span
                  :class="[
                    'mt-1 text-xs font-extrabold tracking-[0.18em] transition-colors',
                    expandedId === faq.id ? 'text-brand' : 'text-white/38',
                  ]"
                >
                  {{ faq.stepNumber }}
                </span>
                <div>
                  <h3 class="text-xl font-extrabold tracking-[-0.025em] text-white sm:text-2xl">
                    {{ faq.question }}
                  </h3>
                  <p class="mt-2 text-[0.94rem] leading-relaxed text-white/58">
                    {{ faq.summary }}
                  </p>
                </div>
              </div>

              <span
                :class="[
                  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border text-base font-bold transition-all duration-300',
                  expandedId === faq.id
                    ? 'rotate-45 border-brand bg-brand text-ink'
                    : 'border-white/20 text-white/75',
                ]"
                aria-hidden="true"
              >
                +
              </span>
            </button>

            <!-- Smooth CSS Grid Height Transition -->
            <div class="nlc-accordion-grid" :data-open="expandedId === faq.id">
              <div class="nlc-accordion-inner">
                <div class="border-t border-white/10 px-5 pb-8 pt-6 sm:px-7 sm:pl-[4.75rem]">
                  <p class="text-lg font-extrabold tracking-tight text-brand">
                    {{ faq.modalTitle }}
                  </p>
                  <p class="mt-2.5 max-w-[560px] text-[0.96rem] leading-[1.72] text-white/74">
                    {{ faq.modalBody }}
                  </p>
                  <div class="mt-5 flex flex-wrap items-center gap-5">
                    <a
                      href="#visit"
                      class="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-white transition hover:text-brand"
                    >
                      <span>Location &amp; Service Times</span>
                      <span aria-hidden="true">→</span>
                    </a>
                    <button
                      type="button"
                      class="text-xs font-semibold text-white/45 underline-offset-4 hover:text-white hover:underline cursor-pointer"
                      @click="emit('selectFaq', faq)"
                    >
                      Quick View
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>
