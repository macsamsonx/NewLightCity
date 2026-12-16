<script setup lang="ts">
import type { SiteSettingsMap } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
}>()

const emit = defineEmits<{
  planVisit: []
}>()

const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | null = null

async function copyAddress() {
  const full = `${props.settings.addressLine1}, ${props.settings.addressLine2}`
  try {
    await navigator.clipboard.writeText(full)
    copied.value = true
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copied.value = false
    }, 2400)
  } catch {
    // Clipboard blocked gracefully
  }
}

onUnmounted(() => {
  if (copyTimer) clearTimeout(copyTimer)
})
</script>

<template>
  <section id="visit" class="nlc-grain relative isolate overflow-hidden bg-ink py-24 text-white sm:py-32">
    <div class="mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">09</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-white/55">{{ settings.visitEyebrow }}</span>
      </div>

      <div class="grid items-stretch gap-12 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
        <!-- Left Structured Visitor Information Hierarchy -->
        <div class="nlc-reveal flex flex-col justify-between">
          <div>
            <h2 class="nlc-section-title text-white">
              {{ settings.visitHeadline }}
            </h2>
            <p class="nlc-lead mt-5 max-w-[460px] text-white/68">
              {{ settings.visitCopy }}
            </p>

            <!-- Structured Campus Info Grid -->
            <div class="mt-9 divide-y divide-white/12 border-y border-white/12">
              <div class="flex items-start justify-between gap-4 py-5">
                <div>
                  <p class="text-[0.68rem] font-extrabold uppercase tracking-[0.2em] text-brand">
                    Campus Address
                  </p>
                  <address class="mt-2 not-italic text-base font-bold leading-relaxed text-white">
                    <div>{{ settings.addressLine1 }}</div>
                    <div class="text-white/70">{{ settings.addressLine2 }}</div>
                  </address>
                </div>

                <button
                  type="button"
                  class="shrink-0 rounded-[4px] border border-white/22 bg-white/[0.04] px-3.5 py-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-white transition hover:border-brand hover:bg-brand hover:text-ink cursor-pointer"
                  @click="copyAddress"
                >
                  {{ copied ? 'Copied ✓' : 'Copy' }}
                </button>
              </div>

              <div class="grid grid-cols-2 gap-6 py-5">
                <div>
                  <p class="text-[0.68rem] font-extrabold uppercase tracking-[0.2em] text-brand">
                    Sunday Worship
                  </p>
                  <p class="mt-1.5 text-sm font-bold text-white">8:00 AM &amp; 2:00 PM</p>
                </div>
                <div>
                  <p class="text-[0.68rem] font-extrabold uppercase tracking-[0.2em] text-brand">
                    Direct Contact
                  </p>
                  <p class="mt-1.5 text-sm font-bold text-white">
                    <a :href="settings.phoneHref" class="transition hover:text-brand">
                      {{ settings.phoneDisplay }}
                    </a>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div class="mt-8 flex flex-wrap items-center gap-3.5">
            <a
              :href="settings.googleMapsShareUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="nlc-btn nlc-btn-primary"
            >
              <span>Open Google Maps</span>
              <span class="nlc-arrow nlc-arrow-diag" aria-hidden="true">↗</span>
            </a>

            <button
              type="button"
              class="nlc-btn nlc-btn-outline-light"
              @click="emit('planVisit')"
            >
              <span>Save Me a Seat</span>
              <span class="nlc-arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        <!-- Right Architectural Framed Map Canvas -->
        <div
          class="nlc-reveal overflow-hidden rounded-[6px] border border-white/15 bg-[#0e141f]"
          style="contain: layout paint;"
        >
          <div class="flex items-center justify-between border-b border-white/10 bg-[#0b0b0b] px-5 py-3.5 text-[0.7rem] font-bold uppercase tracking-[0.18em]">
            <div class="flex items-center gap-2.5 text-white/85">
              <span class="h-1.5 w-1.5 bg-brand" aria-hidden="true" />
              <span>Bustos, Bulacan Campus</span>
            </div>
            <span class="text-white/45">14.95° N · 120.91° E</span>
          </div>

          <div
            class="relative h-[420px] w-full overflow-hidden lg:h-[500px]"
            style="contain: layout paint; transform: translateZ(0);"
          >
            <iframe
              :src="settings.googleMapsEmbedUrl"
              title="New Light City Church location map"
              loading="lazy"
              referrerpolicy="no-referrer-when-downgrade"
              class="block h-[420px] w-full border-0 lg:h-[500px]"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
