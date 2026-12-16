<script setup lang="ts">
import type { SiteSettingsMap, GalleryPhotoItem } from '../../shared/types/site'

defineProps<{
  settings: SiteSettingsMap
  gallery: GalleryPhotoItem[]
}>()

const emit = defineEmits<{
  openPhoto: [index: number]
}>()

function polaroidLayout(idx: number): string {
  switch (idx) {
    case 0:
      return 'md:col-span-7 lg:col-span-6 lg:-rotate-[1.1deg] hover:rotate-0'
    case 1:
      return 'md:col-span-5 lg:col-span-6 lg:mt-14 lg:rotate-[0.9deg] hover:rotate-0'
    case 2:
      return 'md:col-span-4 lg:col-span-4 lg:rotate-[0.7deg] hover:rotate-0'
    case 3:
      return 'md:col-span-4 lg:col-span-4 lg:mt-10 lg:-rotate-[1deg] hover:rotate-0'
    default:
      return 'md:col-span-4 lg:col-span-4 lg:mt-3 lg:rotate-[0.8deg] hover:rotate-0'
  }
}

function aspectClass(idx: number): string {
  if (idx === 0) return 'aspect-[16/11]'
  if (idx === 1) return 'aspect-[5/4]'
  return 'aspect-[4/3.6]'
}
</script>

<template>
  <section class="nlc-grain relative overflow-hidden bg-cream py-24 text-ink sm:py-32">
    <!-- Oversized Subtle Editorial Watermark -->
    <div
      aria-hidden="true"
      class="nlc-watermark-dark pointer-events-none absolute -left-6 top-8 hidden select-none text-[clamp(7rem,16vw,15rem)] font-extrabold uppercase leading-none tracking-[-0.06em] lg:block"
    >
      FAMILY
    </div>

    <div class="relative z-10 mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">06</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-muted">{{ settings.galleryEyebrow }}</span>
      </div>

      <!-- Asymmetrical Split Header -->
      <div class="nlc-reveal grid items-end gap-6 md:grid-cols-[1.2fr_0.8fr]">
        <h2 class="nlc-section-title max-w-[740px] text-ink">
          {{ settings.galleryHeadline }}
        </h2>
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-muted md:text-right">
          0{{ gallery.length }} Community Prints · Click Any Frame To View
        </p>
      </div>

      <!-- Natural Asymmetrical Polaroid-Inspired Print Gallery -->
      <div class="nlc-reveal mt-16 grid grid-cols-1 items-start gap-8 md:grid-cols-12 lg:gap-10">
        <figure
          v-for="(photo, idx) in gallery"
          :key="photo.id"
          role="button"
          tabindex="0"
          :class="[
            'group m-0 rounded-[3px] border border-ink/10 bg-white p-3 pb-5 shadow-[0_18px_48px_rgba(17,17,17,0.09)] transition-all duration-500 ease-out hover:-translate-y-1.5 hover:border-brand/70 hover:shadow-[0_28px_65px_rgba(17,17,17,0.14)] sm:p-3.5 sm:pb-6 cursor-pointer',
            polaroidLayout(idx),
          ]"
          @click="emit('openPhoto', idx)"
          @keydown.enter.prevent="emit('openPhoto', idx)"
          @keydown.space.prevent="emit('openPhoto', idx)"
        >
          <div :class="['nlc-img-reveal w-full overflow-hidden bg-ink/8', aspectClass(idx)]">
            <img
              :src="photo.imageUrl"
              :alt="photo.imageAlt"
              loading="lazy"
              class="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
            />
          </div>

          <!-- Authentic Polaroid Lower Matte Margin Caption -->
          <figcaption class="mt-4 flex items-baseline justify-between gap-4 border-t border-ink/8 px-1 pt-3">
            <div class="flex items-baseline gap-2.5">
              <span class="text-[0.68rem] font-extrabold tracking-[0.18em] text-brand">
                0{{ idx + 1 }}
              </span>
              <span class="text-base font-extrabold tracking-[-0.02em] text-ink">
                {{ photo.caption }}
              </span>
            </div>
            <span class="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted transition-colors group-hover:text-brand">
              Inspect ↗
            </span>
          </figcaption>
        </figure>
      </div>
    </div>
  </section>
</template>
