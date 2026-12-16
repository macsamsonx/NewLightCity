<script setup lang="ts">
import type { SiteSettingsMap, PastorItem } from '../../shared/types/site'

defineProps<{
  settings: SiteSettingsMap
  pastors: PastorItem[]
}>()

const DEFAULT_BIOS = [
  'Serving New Light City Church in Bustos, Bulacan with a passion for biblical teaching, Spirit-led worship, and raising strong disciple-makers across every generation.',
  'Dedicated to building a welcoming spiritual family where individuals discover their God-given calling, grow in Scripture, and step boldly into leadership and community care.',
]

function pastorBio(pastor: PastorItem, idx: number): string {
  return pastor.bio?.trim() || DEFAULT_BIOS[idx % DEFAULT_BIOS.length] || ''
}
</script>

<template>
  <section id="pastors" class="nlc-grain bg-paper py-24 text-ink sm:py-32">
    <div class="mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">07</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-muted">{{ settings.pastorsEyebrow }}</span>
      </div>

      <!-- Editorial Headline + Structured Manrope Pull-Statement (Zero Calligraphy Italics) -->
      <div class="nlc-reveal grid items-end gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-16">
        <h2 class="nlc-section-title text-ink">
          {{ settings.pastorsHeadline }}
        </h2>

        <blockquote class="m-0 border-l-[3px] border-brand pl-6">
          <p class="text-xl font-bold leading-[1.48] tracking-[-0.02em] text-ink sm:text-2xl">
            {{ settings.pastorsQuote }}
          </p>
          <cite class="mt-3 block not-italic text-xs font-bold uppercase tracking-[0.18em] text-muted">
            Pastoral Heart · New Light City Church
          </cite>
        </blockquote>
      </div>

      <!-- Sophisticated Staggered Portraits with Editorial Names & Biographies -->
      <div class="nlc-reveal mt-16 grid items-start gap-12 md:grid-cols-2 lg:gap-16">
        <article
          v-for="(pastor, idx) in pastors"
          :key="pastor.id"
          :class="['group', idx % 2 === 1 ? 'md:mt-20' : '']"
        >
          <!-- Cropped Editorial Portrait -->
          <div class="nlc-img-reveal overflow-hidden rounded-[4px] border border-ink/10 bg-cream">
            <div class="aspect-[4/4.5] overflow-hidden">
              <img
                :src="pastor.photoUrl"
                :alt="pastor.name"
                loading="lazy"
                class="h-full w-full object-cover object-top transition duration-700 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </div>

          <!-- Structured Editorial Nameplate & Biography -->
          <div class="mt-6">
            <div class="flex items-center gap-3">
              <span class="h-[2px] w-8 bg-brand" aria-hidden="true" />
              <span class="text-xs font-extrabold uppercase tracking-[0.2em] text-muted">
                {{ pastor.role }}
              </span>
            </div>

            <h3 class="mt-3 text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-[2.15rem]">
              {{ pastor.name }}
            </h3>

            <p class="mt-3 max-w-[500px] text-[0.96rem] leading-[1.7] text-muted">
              {{ pastorBio(pastor, idx) }}
            </p>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
