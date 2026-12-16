<script setup lang="ts">
import type { SiteSettingsMap } from '../../shared/types/site'

defineProps<{
  settings: SiteSettingsMap
}>()

const currentYear = new Date().getFullYear()
</script>

<template>
  <footer class="nlc-grain relative bg-footer pb-10 pt-20 text-white">
    <!-- Thin Animated Orange Top Rule -->
    <div class="nlc-line-x absolute left-0 right-0 top-0 h-[2px] bg-brand" aria-hidden="true" />

    <div class="mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Large, Bold Manrope 800 Church Wordmark -->
      <div class="flex flex-col justify-between gap-8 border-b border-white/12 pb-14 lg:flex-row lg:items-end">
        <a href="#home" class="group block">
          <span class="block text-[clamp(2.6rem,6.8vw,6.4rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.055em] text-white">
            New Light
          </span>
          <span class="block text-[clamp(2.6rem,6.8vw,6.4rem)] font-extrabold uppercase leading-[0.86] tracking-[-0.055em] text-brand transition-colors group-hover:text-brand-hover">
            City Church
          </span>
        </a>

        <div class="flex items-end justify-between gap-6 lg:flex-col lg:items-end">
          <p class="max-w-[310px] text-[0.94rem] leading-[1.65] text-white/58 lg:text-right">
            {{ settings.footerTagline }}
          </p>
          <a
            href="#home"
            aria-label="Back to top"
            class="nlc-btn nlc-btn-outline-light nlc-btn-sm"
          >
            <span>Top</span>
            <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>

      <!-- Clean 3-Column Navigation Directory -->
      <div class="mt-12 grid grid-cols-1 gap-10 sm:grid-cols-3">
        <div>
          <h4 class="nlc-eyebrow text-brand">Explore</h4>
          <ul class="mt-4 space-y-2.5 text-[0.94rem] font-medium text-white/68">
            <li><a href="#about" class="transition hover:text-white">Mission &amp; Pathway</a></li>
            <li><a href="#ministries" class="transition hover:text-white">Ministries</a></li>
            <li><a href="#messages" class="transition hover:text-white">Messages &amp; Worship</a></li>
            <li><a href="#pastors" class="transition hover:text-white">Pastors</a></li>
          </ul>
        </div>

        <div>
          <h4 class="nlc-eyebrow text-brand">Next Steps</h4>
          <ul class="mt-4 space-y-2.5 text-[0.94rem] font-medium text-white/68">
            <li><a href="#visit" class="transition hover:text-white">Plan a Visit</a></li>
            <li><a href="#connect" class="transition hover:text-white">Join a Cell Group</a></li>
            <li><a href="#connect" class="transition hover:text-white">Volunteer</a></li>
            <li><a href="#connect" class="transition hover:text-white">Prayer Request</a></li>
            <li>
              <NuxtLink to="/admin" class="text-white/40 transition hover:text-brand">
                Admin Portal
              </NuxtLink>
            </li>
          </ul>
        </div>

        <div>
          <h4 class="nlc-eyebrow text-brand">Contact</h4>
          <ul class="mt-4 space-y-2.5 text-[0.94rem] font-medium text-white/68">
            <li>
              <a :href="settings.phoneHref" class="transition hover:text-white">
                {{ settings.phoneDisplay }}
              </a>
            </li>
            <li>
              <a :href="`mailto:${settings.email}`" class="transition hover:text-white">
                {{ settings.email }}
              </a>
            </li>
            <li>
              <a
                :href="settings.facebookUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="transition hover:text-white"
              >
                Facebook ↗
              </a>
            </li>
            <li class="leading-relaxed text-white/52">
              {{ settings.addressLine1 }}, Bustos, Bulacan
            </li>
          </ul>
        </div>
      </div>

      <!-- Refined Bottom Bar -->
      <div
        class="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-6 text-xs font-semibold tracking-[0.04em] text-white/45"
      >
        <p>&copy; {{ currentYear }} {{ settings.churchName }}. All rights reserved.</p>
        <p class="uppercase tracking-[0.18em] text-brand">{{ settings.footerMotto }}</p>
      </div>
    </div>
  </footer>
</template>
