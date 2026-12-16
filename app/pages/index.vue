<script setup lang="ts">
import type { SitePayload, VisitFaqItem, MessageItem } from '../../shared/types/site'
import type { ConnectModalMode } from '../components/ConnectModal.vue'

const { data: site } = await useFetch<SitePayload>('/api/site')

useSmoothScroll()
useScrollReveal()
const { activeSection } = useActiveSection()

const activeFaq = ref<VisitFaqItem | null>(null)
const activeVideo = ref<MessageItem | null>(null)
const activePhotoIdx = ref<number | null>(null)
const connectOpen = ref(false)
const connectMode = ref<ConnectModalMode>('connect')
const connectMinistry = ref<string | undefined>(undefined)

function openConnectModal(mode: ConnectModalMode, ministry?: string) {
  connectMode.value = mode
  connectMinistry.value = ministry
  connectOpen.value = true
}
</script>

<template>
  <div v-if="site" class="min-h-screen bg-paper text-ink">
    <AnnouncementBar :settings="site.settings" />
    <SiteHeader :active-section="activeSection" />

    <main>
      <HeroSection :settings="site.settings" :schedules="site.schedules" />
      <FirstVisitSection
        :settings="site.settings"
        :faqs="site.faqs"
        @select-faq="(faq) => (activeFaq = faq)"
      />
      <MissionPathwaySection :settings="site.settings" :pathway="site.pathway" />
      <MinistriesSection
        :settings="site.settings"
        :ministries="site.ministries"
        @join-ministry="(m) => openConnectModal('ministry', m)"
      />
      <MessagesSection
        :settings="site.settings"
        :messages="site.messages"
        @play-video="(msg) => (activeVideo = msg)"
      />
      <EventsSection :settings="site.settings" :schedules="site.schedules" />
      <GallerySection
        :settings="site.settings"
        :gallery="site.gallery"
        @open-photo="(idx) => (activePhotoIdx = idx)"
      />
      <PastorsSection :settings="site.settings" :pastors="site.pastors" />
      <ScheduleBannerSection :settings="site.settings" :schedules="site.schedules" />
      <LocationMapSection
        :settings="site.settings"
        @plan-visit="openConnectModal('visit')"
      />
      <ConnectPrayerSection
        :settings="site.settings"
        @open-connect="openConnectModal('connect')"
      />
    </main>

    <SiteFooter :settings="site.settings" />
    <FloatingQuickActions :settings="site.settings" />

    <VisitFaqModal :faq="activeFaq" @close="activeFaq = null" />
    <VideoPlayerModal :message="activeVideo" @close="activeVideo = null" />
    <GalleryLightboxModal
      :photos="site.gallery"
      :active-index="activePhotoIdx"
      @close="activePhotoIdx = null"
      @navigate="(idx) => (activePhotoIdx = idx)"
    />
    <ConnectModal
      :open="connectOpen"
      :mode="connectMode"
      :initial-ministry="connectMinistry"
      :ministries="site.ministries"
      :schedules="site.schedules"
      @close="connectOpen = false"
    />
  </div>
</template>
