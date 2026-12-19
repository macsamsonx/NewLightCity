<script setup lang="ts">
const { isLight, toggleTheme } = useAdminTheme()
</script>

<template>
  <button
    type="button"
    :aria-label="isLight ? 'Switch admin to Dark Mode' : 'Switch admin to Light Mode'"
    :aria-pressed="!isLight"
    :title="isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'"
    class="nlc-admin-theme-toggle inline-flex min-h-11 items-center lg:min-h-0 gap-2 rounded-[4px] border border-white/15 bg-white/8 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/85 transition hover:border-brand hover:text-brand cursor-pointer"
    @click="toggleTheme"
  >
    <!-- Moon icon when currently Light (click to switch to Dark) -->
    <svg
      v-if="isLight"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
    <!-- Sun icon when currently Dark (click to switch to Light) -->
    <svg
      v-else
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
      stroke-linejoin="round"
      class="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
    <span>{{ isLight ? 'Dark' : 'Light' }}</span>
  </button>
</template>
