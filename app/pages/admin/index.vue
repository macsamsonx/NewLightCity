<script setup lang="ts">
import { ADMIN_ROLE_LABELS, type AdminRole, type AuthUser } from '../../../shared/types/admin'
import AdminThemeToggle from '../../components/admin/AdminThemeToggle.vue'

useHead({
  title: 'Staff Login | New Light City Church',
})

const { theme } = useAdminTheme()

const { data: sessionData, refresh: refreshSession } = await useFetch<{
  authenticated: boolean
  user: AuthUser | null
}>('/api/admin/session')

const email = ref('')
const password = ref('')
const authError = ref('')
const loggingIn = ref(false)

function portalPathForRole(role: AdminRole): string {
  return role === 'system_admin' ? '/admin/website' : '/admin/lifeclass'
}

onMounted(async () => {
  if (sessionData.value?.authenticated && sessionData.value.user) {
    await navigateTo(portalPathForRole(sessionData.value.user.role))
  }
})

async function handleLogin() {
  authError.value = ''
  loggingIn.value = true
  try {
    const res = await $fetch<{ ok: boolean; authenticated: boolean; user: AuthUser }>(
      '/api/admin/login',
      {
        method: 'POST',
        body: {
          email: email.value.trim(),
          password: password.value,
        },
      },
    )
    password.value = ''
    await refreshSession()
    if (res?.user) {
      await navigateTo(portalPathForRole(res.user.role))
    }
  } catch (err: unknown) {
    authError.value =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
      'Invalid email or password.'
  } finally {
    loggingIn.value = false
  }
}

async function handleSignOut() {
  await $fetch('/api/admin/logout', { method: 'POST' })
  await refreshSession()
}
</script>

<template>
  <div
    :data-admin-theme="theme"
    class="nlc-admin-shell min-h-screen bg-[#070707] text-white selection:bg-brand selection:text-ink"
  >
    <!-- Top Header -->
    <header class="border-b border-white/10 bg-[#090909]">
      <div class="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-4">
        <NuxtLink to="/" class="flex items-center gap-3">
          <span class="nlc-admin-logo-wrap inline-flex shrink-0 items-center justify-center">
            <img src="/images/logo.avif" alt="New Light City Church" class="h-9 w-9 object-contain" />
          </span>
          <div>
            <p class="text-[10px] font-extrabold uppercase tracking-[0.22em] text-brand">
              New Light City Church
            </p>
            <p class="text-sm font-extrabold tracking-tight text-white">Staff & Ministry Portals</p>
          </div>
        </NuxtLink>

        <div class="flex items-center gap-2.5">
          <AdminThemeToggle />
          <NuxtLink
            to="/"
            class="rounded-[4px] border border-white/15 px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/80 transition hover:border-brand hover:text-brand"
          >
            ← Back to Website
          </NuxtLink>
        </div>
      </div>
    </header>

    <main class="mx-auto grid max-w-[1280px] gap-12 px-6 py-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-20">
      <!-- Left Editorial Context -->
      <section class="space-y-8">
        <div>
          <p class="text-xs font-extrabold uppercase tracking-[0.22em] text-brand">
            Role-Based Access Control · /admin
          </p>
          <h1 class="mt-3 text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] text-white sm:text-5xl">
            ONE SIGN-IN.
            <span class="block text-brand">DEDICATED PORTALS.</span>
          </h1>
          <p class="mt-4 max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">
            Sign in with your assigned church staff account. You will be automatically routed to
            either the Website System Admin or the 63-Day LifeClass Management Portal based on your
            role.
          </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
                01 · Portal
              </span>
              <span class="rounded-[4px] border border-brand/35 bg-brand/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-brand">
                System Admin
              </span>
            </div>
            <h2 class="mt-3 text-base font-extrabold tracking-tight text-white">
              Website System Admin
            </h2>
            <p class="mt-1.5 text-xs leading-relaxed text-white/60">
              Update public church website text, upload new photos for Hero, Ministries, Pastors &
              Gallery, manage sermons and schedules, review prayer requests, and govern staff
              accounts.
            </p>
            <p class="mt-3 font-mono text-[11px] text-white/40">/admin/website</p>
          </div>

          <div class="rounded-[6px] border border-white/10 bg-[#111111] p-5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
                02 · Portal
              </span>
              <span class="rounded-[4px] border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-300">
                3 LifeClass Roles
              </span>
            </div>
            <h2 class="mt-3 text-base font-extrabold tracking-tight text-white">
              LifeClass Management
            </h2>
            <p class="mt-1.5 text-xs leading-relaxed text-white/60">
              Run 63-Day LifeClass batches, enroll students, take weekly & Encounter attendance,
              assign and check book activities, track Water Baptism readiness, and share updates
              with Pastors.
            </p>
            <p class="mt-3 font-mono text-[11px] text-white/40">/admin/lifeclass</p>
          </div>
        </div>

        <div class="border-l-2 border-brand pl-4 text-xs leading-relaxed text-white/55">
          <p class="font-bold uppercase tracking-[0.12em] text-white/75">Role Separation</p>
          <p class="mt-1">
            LifeClass accounts (<strong class="text-white/80">LifeClass Admin</strong>,
            <strong class="text-white/80">Coordinator</strong>, and
            <strong class="text-white/80">Pastor</strong>) cannot alter website content. Only
            <strong class="text-white/80">System Admin</strong> manages public site content and
            creates staff accounts.
          </p>
        </div>
      </section>

      <!-- Right Login Card -->
      <section class="rounded-[6px] border border-white/12 bg-[#111111] p-7 sm:p-9">
        <!-- Already signed in banner (fallback during SSR/hydration) -->
        <div
          v-if="sessionData?.authenticated && sessionData.user"
          class="space-y-4"
        >
          <p class="text-xs font-extrabold uppercase tracking-[0.18em] text-emerald-300">
            Active Session Detected
          </p>
          <h2 class="text-2xl font-extrabold tracking-tight text-white">
            Welcome back, {{ sessionData.user.fullName }}
          </h2>
          <p class="text-sm text-white/65">
            Signed in as
            <span class="font-bold text-brand">
              {{ ADMIN_ROLE_LABELS[sessionData.user.role] }}
            </span>
            ({{ sessionData.user.email }}).
          </p>
          <div class="flex flex-wrap gap-3 pt-2">
            <NuxtLink
              :to="portalPathForRole(sessionData.user.role)"
              class="rounded-[4px] bg-brand px-5 py-3 text-xs font-extrabold uppercase tracking-[0.14em] text-ink transition hover:bg-brand-hover"
            >
              Open My Portal →
            </NuxtLink>
            <button
              type="button"
              class="rounded-[4px] border border-white/15 px-4 py-3 text-xs font-extrabold uppercase tracking-[0.14em] text-white/80 transition hover:border-red-400 hover:text-red-300 cursor-pointer"
              @click="handleSignOut"
            >
              Sign Out
            </button>
          </div>
        </div>

        <!-- Email + Password Login Form -->
        <div v-else>
          <p class="text-xs font-extrabold uppercase tracking-[0.18em] text-brand">
            Staff Authentication
          </p>
          <h2 class="mt-2 text-2xl font-extrabold tracking-tight text-white">
            Sign in to your workspace
          </h2>
          <p class="mt-1.5 text-xs text-white/55">
            Enter your New Light City staff email and password.
          </p>

          <form class="mt-6 space-y-4" @submit.prevent="handleLogin">
            <div>
              <label
                for="admin-email"
                class="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/65"
              >
                Staff Email
              </label>
              <input
                id="admin-email"
                v-model="email"
                type="email"
                autocomplete="username"
                placeholder="name@newlightcity.org"
                required
                class="w-full rounded-[4px] border border-white/15 bg-black/55 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-brand focus:outline-none"
              />
            </div>

            <div>
              <label
                for="admin-password"
                class="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/65"
              >
                Password
              </label>
              <input
                id="admin-password"
                v-model="password"
                type="password"
                autocomplete="current-password"
                placeholder="Enter your password"
                required
                class="w-full rounded-[4px] border border-white/15 bg-black/55 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-brand focus:outline-none"
              />
            </div>

            <div
              v-if="authError"
              class="rounded-[4px] border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-300"
            >
              {{ authError }}
            </div>

            <button
              type="submit"
              :disabled="loggingIn"
              class="w-full rounded-[4px] bg-brand py-3.5 text-xs font-extrabold uppercase tracking-[0.16em] text-ink transition hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
            >
              {{ loggingIn ? 'Verifying Credentials...' : 'Sign In →' }}
            </button>
          </form>

          <div class="mt-7 border-t border-white/10 pt-5 text-[11px] leading-relaxed text-white/45">
            Need a new Coordinator, Pastor, or LifeClass Admin account? Request provisioning from
            your <span class="font-semibold text-white/70">System Admin</span>.
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
