<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    activeSection?: string
  }>(),
  {
    activeSection: 'home',
  },
)

const isScrolled = ref(false)
const navOpen = ref(false)

const navLinks = [
  { num: '01', id: 'about', label: 'Mission', href: '#about' },
  { num: '02', id: 'ministries', label: 'Ministries', href: '#ministries' },
  { num: '03', id: 'messages', label: 'Messages', href: '#messages' },
  { num: '04', id: 'events', label: 'Events', href: '#events' },
  { num: '05', id: 'pastors', label: 'Pastors', href: '#pastors' },
]

function handleScroll() {
  isScrolled.value = window.scrollY > 120
}

function closeNav() {
  navOpen.value = false
}

watch(navOpen, (open) => {
  if (import.meta.client) {
    document.body.classList.toggle('modal-open', open)
  }
})

onMounted(() => {
  handleScroll()
  window.addEventListener('scroll', handleScroll, { passive: true })
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  if (import.meta.client) document.body.classList.remove('modal-open')
})
</script>

<template>
  <header
    id="header"
    :class="[
      'left-0 right-0 z-40 transition-all duration-300 ease-out',
      isScrolled
        ? 'fixed top-0 border-b border-white/10 bg-[#090909]/92 shadow-[0_12px_36px_rgba(0,0,0,0.34)] backdrop-blur-xl'
        : 'absolute top-[37px] border-b border-white/10 bg-transparent',
    ]"
  >
    <div
      :class="[
        'mx-auto flex max-w-[1340px] items-center justify-between px-5 transition-all duration-300 sm:px-8',
        isScrolled ? 'py-3' : 'py-4',
      ]"
    >
      <!-- Preserved Brand Logo & Clean Wordmark -->
      <a
        href="#home"
        aria-label="New Light City Church home"
        class="group flex items-center gap-3 text-white"
        @click="closeNav"
      >
        <img
          src="/images/logo.avif"
          alt="New Light City Church logo"
          width="40"
          height="40"
          :class="[
            'object-contain transition-transform duration-300 group-hover:scale-105',
            isScrolled ? 'h-8 w-8' : 'h-10 w-10',
          ]"
        />
        <span class="flex flex-col text-[0.8rem] font-extrabold uppercase leading-[1.04] tracking-[0.1em]">
          <span>New Light</span>
          <span class="text-brand">City Church</span>
        </span>
      </a>

      <!-- Desktop Navigation -->
      <nav aria-label="Main navigation" class="hidden items-center gap-7 lg:flex">
        <a
          v-for="link in navLinks"
          :key="link.href"
          :href="link.href"
          :class="[
            'relative py-2 text-[0.8rem] font-bold uppercase tracking-[0.12em] transition-colors duration-200',
            props.activeSection === link.id ? 'text-white' : 'text-white/70 hover:text-white',
          ]"
        >
          <span>{{ link.label }}</span>
          <span
            :class="[
              'absolute bottom-0 left-0 right-0 h-[2px] bg-brand transition-transform duration-300 origin-left',
              props.activeSection === link.id ? 'scale-x-100' : 'scale-x-0',
            ]"
            aria-hidden="true"
          />
        </a>

        <a href="#visit" class="nlc-btn nlc-btn-primary nlc-btn-sm ml-2">
          <span>Plan a Visit</span>
          <span class="nlc-arrow" aria-hidden="true">→</span>
        </a>
      </nav>

      <!-- Mobile Menu Toggle -->
      <button
        type="button"
        class="inline-flex h-10 items-center gap-2.5 rounded-[4px] border border-white/25 bg-black/45 px-3.5 text-[0.74rem] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-md transition hover:border-brand hover:text-brand lg:hidden cursor-pointer"
        :aria-expanded="navOpen"
        aria-label="Toggle navigation menu"
        @click="navOpen = !navOpen"
      >
        <span>{{ navOpen ? 'Close' : 'Menu' }}</span>
        <span class="text-brand">{{ navOpen ? '×' : '+' }}</span>
      </button>
    </div>

    <!-- Full-Screen Architectural Mobile Navigation Overlay -->
    <Teleport to="body">
      <Transition
        enter-active-class="transition duration-250 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="navOpen"
          class="fixed inset-0 z-[100] flex h-[100dvh] w-screen flex-col justify-between overflow-y-auto bg-noir p-6 text-white lg:hidden"
        >
          <div class="flex items-center justify-between border-b border-white/12 pb-5">
            <div class="flex items-center gap-3">
              <img src="/images/logo.avif" alt="New Light City Church" class="h-9 w-9 object-contain" />
              <span class="text-xs font-extrabold uppercase tracking-[0.14em]">
                New Light <span class="text-brand">City Church</span>
              </span>
            </div>
            <button
              type="button"
              aria-label="Close navigation menu"
              class="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-white/20 text-xl text-white transition hover:border-brand hover:bg-brand hover:text-ink cursor-pointer"
              @click="closeNav"
            >
              &times;
            </button>
          </div>

          <nav aria-label="Mobile editorial navigation" class="my-auto flex flex-col divide-y divide-white/10">
            <a
              v-for="link in navLinks"
              :key="link.href"
              :href="link.href"
              class="group flex items-center justify-between py-4 transition"
              @click="closeNav"
            >
              <div class="flex items-baseline gap-4">
                <span class="text-xs font-bold tracking-[0.18em] text-brand">{{ link.num }}</span>
                <span class="text-3xl font-extrabold tracking-tight text-white group-hover:text-brand">
                  {{ link.label }}
                </span>
              </div>
              <span class="text-base text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-brand">
                →
              </span>
            </a>
          </nav>

          <div class="space-y-4 border-t border-white/12 pt-5">
            <a
              href="#visit"
              class="nlc-btn nlc-btn-primary w-full"
              @click="closeNav"
            >
              <span>Plan Your Visit</span>
              <span class="nlc-arrow" aria-hidden="true">→</span>
            </a>
            <p class="text-center text-xs font-medium tracking-[0.06em] text-white/50">
              Sunday Worship · 8:00 AM &amp; 2:00 PM · Bustos, Bulacan
            </p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </header>
</template>
