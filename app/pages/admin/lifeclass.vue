<script setup lang="ts">
import {
  ADMIN_ROLE_LABELS,
  type AdminRole,
  type AuthUser,
  type LifeClassBatch,
  type LifeClassCurriculumDay,
  type LifeClassOverviewPayload,
} from '../../../shared/types/admin'
import LifeClassOverviewTab from '../../components/lifeclass/LifeClassOverviewTab.vue'
import LifeClassBatchesTab from '../../components/lifeclass/LifeClassBatchesTab.vue'
import LifeClassStudentsTab from '../../components/lifeclass/LifeClassStudentsTab.vue'
import LifeClassAttendanceTab from '../../components/lifeclass/LifeClassAttendanceTab.vue'
import LifeClassActivitiesTab from '../../components/lifeclass/LifeClassActivitiesTab.vue'
import LifeClassCurriculumTab from '../../components/lifeclass/LifeClassCurriculumTab.vue'
import BatchSwitchConfirmModal from '../../components/lifeclass/BatchSwitchConfirmModal.vue'
import AdminConfirmModal from '../../components/admin/AdminConfirmModal.vue'
import AdminThemeToggle from '../../components/admin/AdminThemeToggle.vue'

useHead({
  title: 'LifeClass Portal | New Light City Church',
})

const { theme } = useAdminTheme()

const { data: sessionData, refresh: refreshSession } = await useFetch<{
  authenticated: boolean
  user: AuthUser | null
}>('/api/admin/session')

const user = computed(() => sessionData.value?.user || null)

const LIFECLASS_ROLES: AdminRole[] = ['lifeclass_admin', 'lifeclass_coordinator', 'pastor']
const hasLifeClassAccess = computed(
  () => Boolean(user.value && LIFECLASS_ROLES.includes(user.value.role)),
)

const isPastor = computed(() => user.value?.role === 'pastor')
const canManageBatches = computed(() => user.value?.role === 'lifeclass_admin')
const canEditStudents = computed(
  () => user.value?.role === 'lifeclass_admin' || user.value?.role === 'lifeclass_coordinator',
)
const canTakeAttendance = computed(
  () => user.value?.role === 'lifeclass_admin' || user.value?.role === 'lifeclass_coordinator',
)
const canManageActivities = computed(
  () => user.value?.role === 'lifeclass_admin' || user.value?.role === 'lifeclass_coordinator',
)
const canDeleteRecords = computed(() => user.value?.role === 'lifeclass_admin')

type LifeClassTab = 'overview' | 'batches' | 'students' | 'attendance' | 'activities' | 'curriculum'
const activeTab = ref<LifeClassTab>('overview')
const activityWeek = ref<number>(1)
const mobileMenuOpen = ref(false)

const overview = ref<LifeClassOverviewPayload | null>(null)
const batches = ref<LifeClassBatch[]>([])
const coordinators = ref<Array<{ id: number; fullName: string; email: string; role: string }>>([])
const curriculum = ref<LifeClassCurriculumDay[]>([])
const activeBatchId = ref<number | null>(null)
const pendingSwitchBatchId = ref<number | null>(null)
const switchingBatch = ref(false)
const notice = ref<{ type: 'success' | 'error'; text: string } | null>(null)
const loadingPortal = ref(false)

const activeBatch = computed(
  () => batches.value.find((b) => b.id === activeBatchId.value) || null,
)
const pendingSwitchBatch = computed(
  () => batches.value.find((b) => b.id === pendingSwitchBatchId.value) || null,
)

const navItems = computed(() => [
  {
    id: 'overview' as const,
    label: 'Home',
    hint: 'Summary & quick tasks',
  },
  {
    id: 'students' as const,
    label: 'Students',
    hint: 'Roster, grades & milestones',
    badge: activeBatch.value?.studentCount !== undefined ? String(activeBatch.value.studentCount) : undefined,
  },
  {
    id: 'attendance' as const,
    label: isPastor.value ? 'Attendance' : 'Take Attendance',
    hint: '11 weekly & Encounter sessions',
  },
  {
    id: 'activities' as const,
    label: isPastor.value ? 'Workbooks' : 'Check Workbooks',
    hint: 'Weeks 1–9 daily lessons',
  },
  {
    id: 'batches' as const,
    label: 'Classes / Batches',
    hint: canManageBatches.value ? 'Create or switch classes' : 'View all LifeClass cohorts',
    badge: String(batches.value.length),
  },
  {
    id: 'curriculum' as const,
    label: '63-Day Book Guide',
    hint: 'All 63 devotional lessons',
  },
])

const activePageInfo = computed(() => {
  const map: Record<LifeClassTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Home',
      subtitle: 'Your LifeClass summary, quick actions, and 63-day journey.',
    },
    students: {
      title: 'Students',
      subtitle: 'Click any student name or Progress button to see their attendance and workbook report.',
    },
    attendance: {
      title: isPastor.value ? 'Class Attendance' : 'Take Attendance',
      subtitle: isPastor.value
        ? 'Review weekly class and Encounter Weekend attendance.'
        : 'Pick a session on the left, mark who attended, and click Save.',
    },
    activities: {
      title: isPastor.value ? 'Weekly Workbooks' : 'Check Workbooks',
      subtitle: isPastor.value
        ? 'Review weekly 63-Day LifeClass workbook completion.'
        : 'Choose a week on the left, check off finished days, and save in one step.',
    },
    batches: {
      title: 'Classes / Batches',
      subtitle: canManageBatches.value
        ? 'Create new 63-day LifeClass batches or switch which class you are viewing.'
        : 'Browse all LifeClass batches and switch which class you are viewing.',
    },
    curriculum: {
      title: '63-Day Book Guide',
      subtitle: 'Browse all 9 weeks and 63 daily lessons from the LifeClass Student Book.',
    },
  }
  return map[activeTab.value]
})

function selectNav(tab: LifeClassTab) {
  activeTab.value = tab
  mobileMenuOpen.value = false
}

function openActivityWeek(weekNumber: number) {
  activityWeek.value = weekNumber
  activeTab.value = 'activities'
  mobileMenuOpen.value = false
}

function showNotice(payload: { type: 'success' | 'error'; text: string }) {
  notice.value = payload
}

async function refreshPortalData() {
  if (!hasLifeClassAccess.value || !import.meta.client) return
  loadingPortal.value = true
  try {
    const [ovRes, batchRes] = await Promise.all([
      $fetch<LifeClassOverviewPayload>('/api/lifeclass/overview'),
      $fetch<{
        batches: LifeClassBatch[]
        coordinators: Array<{ id: number; fullName: string; email: string; role: string }>
      }>('/api/lifeclass/batches'),
    ])
    overview.value = ovRes
    batches.value = batchRes.batches
    coordinators.value = batchRes.coordinators

    if (!activeBatchId.value || !batchRes.batches.some((b) => b.id === activeBatchId.value)) {
      const preferred =
        batchRes.batches.find((b) => b.status === 'active') || batchRes.batches[0] || null
      activeBatchId.value = preferred ? preferred.id : null
    }
  } catch (err: unknown) {
    showNotice({
      type: 'error',
      text:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Unable to load LifeClass portal data.',
    })
  } finally {
    loadingPortal.value = false
  }
}

async function loadCurriculum() {
  if (!hasLifeClassAccess.value || !import.meta.client) return
  try {
    const res = await $fetch<{ days: LifeClassCurriculumDay[] }>('/api/lifeclass/curriculum')
    curriculum.value = res.days
  } catch {
    // Non-fatal
  }
}

onMounted(async () => {
  if (!sessionData.value?.authenticated) {
    await navigateTo('/admin')
    return
  }
  if (hasLifeClassAccess.value) {
    await Promise.all([refreshPortalData(), loadCurriculum()])
  }
})

async function logout() {
  await $fetch('/api/admin/logout', { method: 'POST' })
  await refreshSession()
  await navigateTo('/admin')
}

function requestSelectBatch(batchId: number) {
  if (!batchId || batchId === activeBatchId.value) return
  pendingSwitchBatchId.value = batchId
}

function handleBatchDropdownChange(event: Event) {
  const select = event.target as HTMLSelectElement
  const nextId = Number(select.value)
  select.value = activeBatchId.value ? String(activeBatchId.value) : ''
  if (Number.isInteger(nextId) && nextId > 0 && nextId !== activeBatchId.value) {
    pendingSwitchBatchId.value = nextId
  }
}

function handleCreatedBatch(batchId: number) {
  activeBatchId.value = batchId
}

function cancelBatchSwitch() {
  pendingSwitchBatchId.value = null
}

async function confirmBatchSwitch(payload: { batchId: number; activateStatus: boolean }) {
  const target = batches.value.find((b) => b.id === payload.batchId)
  if (!target) {
    pendingSwitchBatchId.value = null
    return
  }

  switchingBatch.value = true
  try {
    if (payload.activateStatus && canManageBatches.value) {
      await $fetch(`/api/lifeclass/batches/${target.id}`, {
        method: 'PATCH',
        body: { status: 'active' },
      })
      await refreshPortalData()
      activeBatchId.value = target.id
      showNotice({
        type: 'success',
        text: `Activated and switched to ${target.name}.`,
      })
    } else {
      activeBatchId.value = target.id
      showNotice({
        type: 'success',
        text: `Now viewing ${target.name} (${formatStatusLabel(target.status)}).`,
      })
    }
    pendingSwitchBatchId.value = null
    mobileMenuOpen.value = false
  } catch (err: unknown) {
    showNotice({
      type: 'error',
      text:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Failed to switch batch.',
    })
  } finally {
    switchingBatch.value = false
  }
}

function formatStatusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

function roleBadgeStyle(role: AdminRole): string {
  if (role === 'lifeclass_admin') return 'border-brand/50 bg-brand/15 text-brand'
  if (role === 'lifeclass_coordinator') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
}
</script>

<template>
  <div
    :data-admin-theme="theme"
    class="nlc-admin-shell min-h-screen bg-[#070707] text-white selection:bg-brand selection:text-ink"
  >
    <!-- Restricted Portal Notice for system_admin visiting /admin/lifeclass -->
    <template v-if="user && !hasLifeClassAccess">
      <header class="border-b border-white/10 bg-[#090909]">
        <div class="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <div class="flex items-center gap-3">
            <span class="nlc-admin-logo-wrap inline-flex shrink-0 items-center justify-center">
              <img src="/images/logo.avif" alt="NLC" class="h-8 w-8 object-contain" />
            </span>
            <span class="text-sm font-extrabold text-white">New Light City · LifeClass</span>
          </div>
          <AdminThemeToggle />
        </div>
      </header>
      <main class="mx-auto max-w-lg px-6 py-14">
        <section class="rounded-[6px] border border-brand/40 bg-[#111111] p-8">
          <p class="text-xs font-extrabold uppercase tracking-[0.2em] text-brand">
            Separated Ministry Portal
          </p>
          <h2 class="mt-2 text-2xl font-extrabold tracking-tight text-white">
            LifeClass Roles Only
          </h2>
          <p class="mt-3 text-sm leading-relaxed text-white/65">
            You are currently signed in as <strong class="text-white">{{ user.fullName }}</strong>
            ({{ ADMIN_ROLE_LABELS[user.role] }}). The LifeClass portal is scoped to
            <strong class="text-white">LifeClass Admin</strong>,
            <strong class="text-white">Coordinator</strong>, and
            <strong class="text-white">Pastor</strong> accounts.
          </p>
          <div class="mt-6 flex flex-wrap gap-3">
            <NuxtLink
              to="/admin/website"
              class="rounded-[4px] bg-brand px-5 py-3 text-xs font-extrabold uppercase tracking-[0.14em] text-ink hover:bg-brand-hover"
            >
              Return to Website System Admin →
            </NuxtLink>
            <button
              type="button"
              class="rounded-[4px] border border-white/15 px-4 py-3 text-xs font-extrabold uppercase tracking-[0.14em] text-white/75 hover:border-red-400 hover:text-red-300 cursor-pointer"
              @click="logout"
            >
              Switch Account
            </button>
          </div>
        </section>
      </main>
    </template>

    <!-- AUTHENTICATED LIFECLASS WORKSPACE WITH CLEAN LEFT SIDEBAR -->
    <div v-else-if="hasLifeClassAccess && user" class="flex min-h-screen">
      <!-- Mobile Drawer Backdrop -->
      <div
        v-if="mobileMenuOpen"
        class="fixed inset-0 z-30 bg-[rgba(17,17,17,0.55)] backdrop-blur-[2px] lg:hidden"
        @click="mobileMenuOpen = false"
      />

      <!-- LEFT SIDEBAR -->
      <aside
        :class="[
          'nlc-admin-sidebar fixed inset-y-0 left-0 z-40 flex w-[272px] shrink-0 flex-col border-r border-white/10 bg-[#0b0b0b] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full',
        ]"
      >
        <!-- Brand Header -->
        <div class="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div class="flex items-center gap-3">
            <span class="nlc-admin-logo-wrap inline-flex shrink-0 items-center justify-center">
              <img src="/images/logo.avif" alt="NLC" class="h-8 w-8 object-contain" />
            </span>
            <div class="min-w-0">
              <p class="text-sm font-extrabold leading-tight text-white">LifeClass Portal</p>
              <span
                :class="[
                  'mt-1 inline-block rounded-[4px] border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.14em]',
                  roleBadgeStyle(user.role),
                ]"
              >
                {{ ADMIN_ROLE_LABELS[user.role] }}
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close navigation menu"
            class="rounded-[4px] p-1.5 text-white/65 hover:text-white lg:hidden cursor-pointer"
            @click="mobileMenuOpen = false"
          >
            ✕
          </button>
        </div>

        <!-- Current Class Switcher Card -->
        <div v-if="batches.length > 0" class="border-b border-white/10 px-4 py-3.5">
          <label
            for="sidebar-batch-select"
            class="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/50"
          >
            Current Class
          </label>
          <select
            id="sidebar-batch-select"
            :value="activeBatchId ?? ''"
            class="mt-1.5 w-full rounded-[4px] border border-brand/45 bg-[#12100d] px-3 py-2 text-xs font-extrabold text-white focus:border-brand focus:outline-none"
            @change="handleBatchDropdownChange"
          >
            <option v-for="b in batches" :key="b.id" :value="b.id">
              {{ b.name }} · {{ formatStatusLabel(b.status) }}
            </option>
          </select>
          <p v-if="activeBatch" class="mt-1.5 truncate text-[11px] text-white/50">
            {{ activeBatch.meetingSchedule }}
          </p>
        </div>

        <!-- Primary Icon Navigation -->
        <nav aria-label="LifeClass Navigation" class="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <button
            v-for="item in navItems"
            :key="item.id"
            type="button"
            :class="[
              'group flex w-full items-center gap-3 rounded-[5px] px-3 py-2.5 text-left transition cursor-pointer',
              activeTab === item.id
                ? 'bg-brand text-ink shadow-xs'
                : 'text-white/80 hover:bg-white/8 hover:text-white',
            ]"
            @click="selectNav(item.id)"
          >
            <!-- Crisp Icon per Menu Item -->
            <span
              :class="[
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px]',
                activeTab === item.id ? 'bg-black/12 text-ink' : 'bg-white/8 text-brand',
              ]"
              aria-hidden="true"
            >
              <!-- Home -->
              <svg v-if="item.id === 'overview'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
              <!-- Students -->
              <svg v-else-if="item.id === 'students'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <!-- Attendance -->
              <svg v-else-if="item.id === 'attendance'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
                <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                <path d="m9 14 2 2 4-4" />
              </svg>
              <!-- Workbooks -->
              <svg v-else-if="item.id === 'activities'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <!-- Batches -->
              <svg v-else-if="item.id === 'batches'" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
                <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                <line x1="16" x2="16" y1="2" y2="6" />
                <line x1="8" x2="8" y1="2" y2="6" />
                <line x1="3" x2="21" y1="10" y2="10" />
              </svg>
              <!-- 63-Day Book -->
              <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
            </span>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="truncate text-sm font-extrabold leading-tight">{{ item.label }}</span>
                <span
                  v-if="item.badge"
                  :class="[
                    'rounded-[4px] px-1.5 py-0.5 text-[10px] font-extrabold',
                    activeTab === item.id ? 'bg-black/15 text-ink' : 'bg-white/10 text-white/65',
                  ]"
                >
                  {{ item.badge }}
                </span>
              </div>
              <p
                :class="[
                  'mt-0.5 truncate text-[11px]',
                  activeTab === item.id ? 'text-ink/75 font-semibold' : 'text-white/45',
                ]"
              >
                {{ item.hint }}
              </p>
            </div>
          </button>
        </nav>

        <!-- Sidebar Footer: User & Quick Controls -->
        <div class="space-y-3 border-t border-white/10 px-4 py-4">
          <div class="min-w-0">
            <p class="truncate text-xs font-extrabold text-white">{{ user.fullName }}</p>
            <p class="truncate text-[11px] text-white/50">{{ user.email }}</p>
          </div>
          <div class="flex items-center gap-2">
            <NuxtLink
              to="/"
              class="flex-1 rounded-[4px] border border-white/15 px-3 py-2 text-center text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/80 transition hover:border-brand hover:text-brand"
            >
              Website
            </NuxtLink>
            <button
              type="button"
              class="flex-1 rounded-[4px] bg-white/10 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white transition hover:bg-red-500/80 cursor-pointer"
              @click="logout"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      <!-- MAIN CONTENT COLUMN -->
      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Clean Top Context Header -->
        <header class="sticky top-0 z-20 border-b border-white/10 bg-[#090909]/95 backdrop-blur">
          <div class="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
            <div class="flex min-w-0 items-center gap-3">
              <!-- Mobile Menu Trigger -->
              <button
                type="button"
                aria-label="Open menu"
                class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-white/15 bg-white/8 text-white lg:hidden cursor-pointer"
                @click="mobileMenuOpen = true"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="h-4.5 w-4.5">
                  <line x1="4" x2="20" y1="6" y2="6" />
                  <line x1="4" x2="20" y1="12" y2="12" />
                  <line x1="4" x2="20" y1="18" y2="18" />
                </svg>
              </button>

              <div class="min-w-0">
                <h1 class="truncate text-base font-extrabold tracking-tight text-white sm:text-lg">
                  {{ activePageInfo.title }}
                </h1>
                <p class="hidden truncate text-xs text-white/55 sm:block">
                  {{ activePageInfo.subtitle }}
                </p>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-2.5">
              <span
                v-if="activeBatch"
                class="hidden rounded-[4px] border border-brand/35 bg-brand/10 px-2.5 py-1.5 text-xs font-extrabold text-brand md:inline-block"
              >
                {{ activeBatch.name }}
              </span>
              <AdminThemeToggle />
            </div>
          </div>
        </header>

        <!-- Page Body -->
        <main class="mx-auto w-full max-w-[1200px] flex-1 px-5 py-7 sm:px-8">
          <!-- Feedback Banner -->
          <div
            v-if="notice"
            :class="[
              'mb-6 flex items-center justify-between gap-4 rounded-[4px] border px-4 py-3 text-xs font-bold',
              notice.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/35 bg-red-500/10 text-red-300',
            ]"
          >
            <span>{{ notice.text }}</span>
            <button
              type="button"
              class="text-white/60 hover:text-white cursor-pointer"
              @click="notice = null"
            >
              ✕
            </button>
          </div>

          <p v-if="loadingPortal && !overview" class="text-sm text-white/60">
            Loading your LifeClass dashboard...
          </p>

          <LifeClassOverviewTab
            v-else-if="activeTab === 'overview'"
            :overview="overview"
            :active-batch-id="activeBatchId"
            :user-name="user.fullName"
            :user-role="user.role"
            :can-manage-batches="canManageBatches"
            @select-batch="requestSelectBatch"
            @open-tab="selectNav"
            @refresh="refreshPortalData"
            @notice="showNotice"
          />

          <LifeClassBatchesTab
            v-else-if="activeTab === 'batches'"
            :batches="batches"
            :coordinators="coordinators"
            :active-batch-id="activeBatchId"
            :can-manage-batches="canManageBatches"
            @select-batch="requestSelectBatch"
            @created-batch="handleCreatedBatch"
            @refresh="refreshPortalData"
            @notice="showNotice"
          />

          <LifeClassStudentsTab
            v-else-if="activeTab === 'students'"
            :batch-id="activeBatchId"
            :batch-name="activeBatch?.name || ''"
            :can-edit-students="canEditStudents"
            :can-delete-records="canDeleteRecords"
            @refresh-overview="refreshPortalData"
            @notice="showNotice"
          />

          <LifeClassAttendanceTab
            v-else-if="activeTab === 'attendance'"
            :batch-id="activeBatchId"
            :batch-name="activeBatch?.name || ''"
            :can-take-attendance="canTakeAttendance"
            @refresh-overview="refreshPortalData"
            @notice="showNotice"
          />

          <LifeClassActivitiesTab
            v-else-if="activeTab === 'activities'"
            :batch-id="activeBatchId"
            :batch-name="activeBatch?.name || ''"
            :initial-week="activityWeek"
            :can-manage-activities="canManageActivities"
            :can-delete-records="canDeleteRecords"
            @refresh-overview="refreshPortalData"
            @notice="showNotice"
          />

          <LifeClassCurriculumTab
            v-else-if="activeTab === 'curriculum'"
            :days="curriculum"
            :active-batch-id="activeBatchId"
            :active-batch-name="activeBatch?.name || ''"
            :can-manage-activities="canManageActivities"
            @open-week="openActivityWeek"
            @assigned="refreshPortalData"
            @notice="showNotice"
          />
        </main>
      </div>
    </div>

    <!-- Batch Switch Caution & Warning Modal -->
    <BatchSwitchConfirmModal
      :current-batch="activeBatch"
      :target-batch="pendingSwitchBatch"
      :can-manage-batches="canManageBatches"
      :busy="switchingBatch"
      @cancel="cancelBatchSwitch"
      @confirm="confirmBatchSwitch"
    />

    <!-- Global Theme-Aware Confirmation Modal -->
    <AdminConfirmModal />
  </div>
</template>
