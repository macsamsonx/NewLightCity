<script setup lang="ts">
import type { SiteSettingsMap, MessageItem } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
  messages: MessageItem[]
}>()

const emit = defineEmits<{
  playVideo: [message: MessageItem]
}>()

const featuredIdx = ref(0)
const featured = computed(() => props.messages[featuredIdx.value] || props.messages[0])

function handleWatch(item: MessageItem, event: MouseEvent) {
  if (item.videoEmbedUrl) {
    event.preventDefault()
    emit('playVideo', item)
  }
}
</script>

<template>
  <section id="messages" class="nlc-grain nlc-light-rays-dark relative overflow-hidden bg-ink py-24 text-white sm:py-32">
    <div class="relative z-10 mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">04</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-white/55">{{ settings.messagesEyebrow }}</span>
      </div>

      <!-- Editorial Headline with Selective Outlined Typography -->
      <div class="nlc-reveal flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
        <h2 class="nlc-section-title max-w-[760px] uppercase text-white">
          <span class="block">Faith for</span>
          <span class="nlc-outline-white block">real life.</span>
        </h2>

        <a
          :href="settings.facebookUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="nlc-btn nlc-btn-primary shrink-0"
        >
          <span>Watch on Facebook</span>
          <span class="nlc-arrow nlc-arrow-diag" aria-hidden="true">↗</span>
        </a>
      </div>

      <!-- Editorial Media Platform Layout -->
      <div v-if="featured" class="nlc-reveal mt-14 grid items-stretch gap-6 lg:grid-cols-[1.35fr_0.85fr] lg:gap-8">
        <!-- Left Featured Screening Frame -->
        <a
          :href="featured.externalUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="group flex flex-col overflow-hidden rounded-[6px] border border-white/14 bg-[#0d0d0d] transition-colors hover:border-brand/60"
          @click="handleWatch(featured, $event)"
        >
          <!-- Editorial Media Top Bar -->
          <div class="flex items-center justify-between border-b border-white/10 px-5 py-3 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-white/55">
            <div class="flex items-center gap-2.5">
              <span class="h-1.5 w-1.5 bg-brand" aria-hidden="true" />
              <span class="text-white/90">Featured Archive · 0{{ featuredIdx + 1 }}</span>
            </div>
            <span>{{ featured.videoEmbedUrl ? 'Play On Site' : 'Facebook Broadcast' }}</span>
          </div>

          <!-- 16:9 Cinema Frame -->
          <div class="relative aspect-[16/9] w-full overflow-hidden bg-black">
            <img
              :src="featured.thumbnailUrl"
              :alt="featured.thumbnailAlt"
              loading="lazy"
              class="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent"
            />
            <span
              class="absolute bottom-5 left-5 inline-flex h-14 w-14 items-center justify-center rounded-[4px] bg-brand pl-0.5 text-lg font-extrabold text-ink transition-transform duration-300 group-hover:scale-105 group-hover:bg-white"
              aria-hidden="true"
            >
              ▶
            </span>
          </div>

          <!-- Editorial Screening Metadata Footer -->
          <div class="flex flex-1 flex-col justify-between gap-4 p-6 sm:p-7">
            <div>
              <span class="text-[0.7rem] font-extrabold uppercase tracking-[0.18em] text-brand">
                {{ featured.category }}
              </span>
              <h3 class="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-3xl">
                {{ featured.title }}
              </h3>
              <p class="mt-2.5 max-w-[560px] text-[0.95rem] leading-relaxed text-white/65">
                {{ featured.description }}
              </p>
            </div>

            <div class="flex items-center justify-between border-t border-white/10 pt-4 text-xs font-bold uppercase tracking-[0.16em] text-white/75">
              <span>{{ featured.speaker || 'New Light City Church' }}</span>
              <span class="inline-flex items-center gap-2 text-brand transition-transform group-hover:translate-x-1">
                <span>Watch Message</span>
                <span aria-hidden="true">↗</span>
              </span>
            </div>
          </div>
        </a>

        <!-- Right Curated Editorial Playlist -->
        <div class="flex flex-col justify-between rounded-[6px] border border-white/12 bg-[#131313]">
          <div class="flex items-center justify-between border-b border-white/10 px-6 py-4 text-[0.72rem] font-bold uppercase tracking-[0.18em] text-white/50">
            <span>Message Archive</span>
            <span class="text-brand">0{{ featuredIdx + 1 }} / 0{{ messages.length }}</span>
          </div>

          <div class="flex flex-1 flex-col divide-y divide-white/10">
            <button
              v-for="(item, idx) in messages"
              :key="item.id"
              type="button"
              :class="[
                'group relative flex flex-1 items-center gap-4 px-5 py-5 text-left transition-colors duration-200 cursor-pointer',
                featuredIdx === idx ? 'bg-white/[0.05]' : 'hover:bg-white/[0.025]',
              ]"
              @click="featuredIdx = idx"
            >
              <span
                :class="[
                  'absolute bottom-0 left-0 top-0 w-[3px] bg-brand transition-transform duration-300 origin-top',
                  featuredIdx === idx ? 'scale-y-100' : 'scale-y-0',
                ]"
                aria-hidden="true"
              />

              <div class="relative h-20 w-28 shrink-0 overflow-hidden rounded-[4px] bg-black">
                <img
                  :src="item.thumbnailUrl"
                  :alt="item.thumbnailAlt"
                  loading="lazy"
                  class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <span
                  :class="[
                    'absolute bottom-1.5 left-1.5 inline-flex h-6 w-6 items-center justify-center rounded-[3px] pl-0.5 text-[9px] font-extrabold transition-colors',
                    featuredIdx === idx ? 'bg-brand text-ink' : 'bg-black/75 text-white',
                  ]"
                  aria-hidden="true"
                >
                  ▶
                </span>
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-[0.66rem] font-extrabold uppercase tracking-[0.16em] text-brand">
                    0{{ idx + 1 }} · {{ item.category }}
                  </span>
                </div>
                <h4 class="mt-1 line-clamp-2 text-base font-extrabold leading-snug tracking-tight text-white">
                  {{ item.title }}
                </h4>
                <p class="mt-1 line-clamp-1 text-xs text-white/52">
                  {{ item.description }}
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
