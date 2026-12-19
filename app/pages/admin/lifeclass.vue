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
import LifeClassBottomNav from '../../components/lifeclass/LifeClassBottomNav.vue'
import LifeClassNavIcon from '../../components/lifeclass/LifeClassNavIcon.vue'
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
/** Week opened from the Book Guide. null = the week the class is in today. */
const activityWeek = ref<number | null>(null)
/** Student whose report should open when the Students page appears. */
const openStudentId = ref<number | null>(null)
const mobileMenuOpen = ref(false)

const overview = ref<LifeClassOverviewPayload | null>(null)
const batches = ref<LifeClassBatch[]>([])
const coordinators = ref<Array<{ id: number; fullName: string; email: string; role: string }>>([])
const curriculum = ref<LifeClassCurriculumDay[]>([])
const activeBatchId = ref<number | null>(null)
const pendingSwitchBatchId = ref<number | null>(null)
const switchingBatch = ref(false)
const notice = ref<{ type: 'success' | 'error'; text: string } | null>(null)
const portalLoadFailed = ref(false)

const activeBatch = computed(
  () => batches.value.find((b) => b.id === activeBatchId.value) || null,
)
const currentWeek = computed(() => lifeclassCurrentWeek(activeBatch.value))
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
      subtitle: 'Select a student to see their attendance and workbook report.',
    },
    attendance: {
      title: isPastor.value ? 'Class Attendance' : 'Take Attendance',
      subtitle: isPastor.value
        ? 'Review weekly class and Encounter Weekend attendance.'
        : 'Choose a session, tap anyone who is absent, then save.',
    },
    activities: {
      title: isPastor.value ? 'Weekly Workbooks' : 'Check Workbooks',
      subtitle: isPastor.value
        ? 'Review weekly 63-Day LifeClass workbook completion.'
        : 'Choose a week, tap what each student finished, then save.',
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

// Unsaved marks or checks: ask before anything that would discard them.
const { openConfirm } = useConfirmDialog()
const hasUnsavedWork = ref(false)

async function confirmLeaveUnsaved(): Promise<boolean> {
  if (!hasUnsavedWork.value) return true
  const isAttendance = activeTab.value === 'attendance'
  return await openConfirm({
    tone: 'warning',
    eyebrow: isAttendance ? 'Unsaved Attendance' : 'Unsaved Workbook Checks',
    title: 'Leave without saving?',
    description: isAttendance
      ? 'The attendance marks you changed will be lost.'
      : 'The workbook boxes you changed will be lost.',
    confirmLabel: 'Leave Without Saving',
    cancelLabel: 'Keep Editing',
  })
}

// Another class opens on its own current week.
watch(activeBatchId, () => {
  activityWeek.value = null
})

onBeforeRouteLeave(() => confirmLeaveUnsaved())

async function selectNav(tab: LifeClassTab) {
  if (tab !== activeTab.value) {
    if (!(await confirmLeaveUnsaved())) return
    hasUnsavedWork.value = false
    activityWeek.value = null
  }
  activeTab.value = tab
  mobileMenuOpen.value = false
}

function openActivityWeek(weekNumber: number) {
  activityWeek.value = weekNumber
  activeTab.value = 'activities'
  mobileMenuOpen.value = false
}

async function openStudentReport(studentId: number) {
  openStudentId.value = studentId
  await selectNav('students')
}

let noticeTimer: ReturnType<typeof setTimeout> | undefined

function showNotice(payload: { type: 'success' | 'error'; text: string }) {
  clearTimeout(noticeTimer)
  notice.value = payload
  // Errors stay until closed so they are never missed.
  if (payload.type === 'success') {
    noticeTimer = setTimeout(() => {
      notice.value = null
    }, 5000)
  }
}

onBeforeUnmount(() => clearTimeout(noticeTimer))

async function refreshPortalData() {
  if (!hasLifeClassAccess.value || !import.meta.client) return
  portalLoadFailed.value = false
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
    portalLoadFailed.value = true
    showNotice({
      type: 'error',
      text:
        (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
        'Unable to load LifeClass portal data.',
    })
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
  if (!(await confirmLeaveUnsaved())) return
  hasUnsavedWork.value = false
  await $fetch('/api/admin/logout', { method: 'POST' })
  await refreshSession()
  await navigateTo('/admin')
}

async function requestSelectBatch(batchId: number) {
  if (!batchId || batchId === activeBatchId.value) return
  if (!(await confirmLeaveUnsaved())) return
  pendingSwitchBatchId.value = batchId
}

function handleBatchDropdownChange(event: Event) {
  const select = event.target as HTMLSelectElement
  const nextId = Number(select.value)
  select.value = activeBatchId.value ? String(activeBatchId.value) : ''
  if (Number.isInteger(nextId) && nextId > 0 && nextId !== activeBatchId.value) {
    requestSelectBatch(nextId)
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
    class="nlc-admin-shell nlc-lifeclass min-h-screen bg-[#070707] text-white selection:bg-brand selection:text-ink"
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
          'nlc-admin-sidebar fixed inset-y-0 left-0 z-40 flex w-[272px] shrink-0 flex-col border-r border-white/10 bg-[#0b0b0b] transition-[translate,visibility] duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full max-lg:invisible',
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
                  'mt-1 inline-block rounded-[4px] border px-1.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.14em]',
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
            class="flex h-11 w-11 items-center justify-center rounded-[4px] text-white/65 hover:text-white lg:hidden cursor-pointer"
            @click="mobileMenuOpen = false"
          >
            ✕
          </button>
        </div>

        <!-- Current Class Switcher Card -->
        <div v-if="batches.length > 0" class="border-b border-white/10 px-4 py-3.5">
          <label
            for="sidebar-batch-select"
            class="block text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/50"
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
            <span
              :class="[
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px]',
                activeTab === item.id ? 'bg-black/12 text-ink' : 'bg-white/8 text-brand',
              ]"
              aria-hidden="true"
            >
              <LifeClassNavIcon :name="item.id" class="h-4 w-4" />
            </span>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="truncate text-sm font-extrabold leading-tight">{{ item.label }}</span>
                <span
                  v-if="item.badge"
                  :class="[
                    'rounded-[4px] px-1.5 py-0.5 text-[11px] font-extrabold',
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
              class="flex min-h-11 flex-1 items-center justify-center rounded-[4px] border border-white/15 px-3 text-center text-[11px] lg:min-h-9 font-extrabold uppercase tracking-[0.1em] text-white/80 transition hover:border-brand hover:text-brand"
            >
              Website
            </NuxtLink>
            <button
              type="button"
              class="min-h-11 flex-1 rounded-[4px] bg-white/10 px-3 text-[11px] lg:min-h-9 font-extrabold uppercase tracking-[0.1em] text-white transition hover:bg-red-500/80 cursor-pointer"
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
        <header
          class="sticky top-0 z-20 h-[var(--lc-head-h)] border-b border-white/10 bg-[#090909]/95 backdrop-blur"
        >
          <div
            class="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8"
          >
            <div class="min-w-0">
              <h1 class="truncate text-base font-extrabold tracking-tight text-white sm:text-lg">
                {{ activePageInfo.title }}
              </h1>
              <p v-if="activeBatch" class="truncate text-xs font-semibold text-brand lg:hidden">
                {{ activeBatch.name }}
              </p>
              <p class="hidden truncate text-xs text-white/55 lg:block">
                {{ activePageInfo.subtitle }}
              </p>
            </div>

            <div class="flex shrink-0 items-center gap-2.5">
              <span
                v-if="activeBatch"
                class="hidden rounded-[4px] border border-brand/35 bg-brand/10 px-2.5 py-1.5 text-xs font-extrabold text-brand lg:inline-block"
              >
                {{ activeBatch.name }}
              </span>
              <AdminThemeToggle />
            </div>
          </div>
        </header>

        <!-- Page Body -->
        <main class="mx-auto mb-[var(--lc-nav-h)] w-full max-w-[1200px] flex-1 px-5 py-5 sm:px-8 lg:py-7">
          <p v-if="!overview && !portalLoadFailed" class="text-sm text-white/60">
            Loading your LifeClass dashboard...
          </p>
          <p v-else-if="!overview" class="text-sm text-white/75">
            Your classes could not be loaded.
            <button
              type="button"
              class="h-11 font-extrabold text-brand underline cursor-pointer"
              @click="refreshPortalData"
            >
              Try again
            </button>
          </p>

          <LifeClassOverviewTab
            v-else-if="activeTab === 'overview'"
            :overview="overview"
            :active-batch-id="activeBatchId"
            :user-name="user.fullName"
            :user-role="user.role"
            :can-manage-batches="canManageBatches"
            @select-batch="requestSelectBatch"
            :current-week="currentWeek"
            @open-tab="selectNav"
            @open-student="openStudentReport"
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
            :attention-items="overview?.attentionItems || []"
            :open-student-id="openStudentId"
            :can-edit-students="canEditStudents"
            @opened-student="openStudentId = null"
            :can-delete-records="canDeleteRecords"
            @refresh-overview="refreshPortalData"
            @notice="showNotice"
          />

          <LifeClassAttendanceTab
            v-else-if="activeTab === 'attendance'"
            :batch-id="activeBatchId"
            :batch-name="activeBatch?.name || ''"
            :can-take-attendance="canTakeAttendance"
            @update:dirty="hasUnsavedWork = $event"
            @refresh-overview="refreshPortalData"
            @notice="showNotice"
          />

          <LifeClassActivitiesTab
            v-else-if="activeTab === 'activities'"
            :batch-id="activeBatchId"
            :batch-name="activeBatch?.name || ''"
            :initial-week="activityWeek ?? currentWeek"
            @update:dirty="hasUnsavedWork = $event"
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
            :current-week="currentWeek"
            :can-manage-activities="canManageActivities"
            @open-week="openActivityWeek"
            @assigned="refreshPortalData"
            @notice="showNotice"
          />
        </main>
      </div>
    </div>

    <LifeClassBottomNav
      v-if="hasLifeClassAccess && user"
      :active-tab="activeTab"
      :more-open="mobileMenuOpen"
      @select="selectNav"
      @more="mobileMenuOpen = true"
    />

    <!-- Messages: above the tab bar, and above the save bar on pages that have one -->
    <div
      v-if="notice"
      :role="notice.type === 'error' ? 'alert' : 'status'"
      :class="[
        'fixed inset-x-4 z-[60] flex items-center justify-between gap-3 rounded-[6px] border bg-[#111111] py-1 pl-4 pr-1 text-sm font-bold shadow-2xl sm:left-auto sm:right-6 sm:w-96',
        activeTab === 'attendance' || activeTab === 'activities'
          ? 'bottom-[calc(var(--lc-nav-h)+92px)]'
          : 'bottom-[calc(var(--lc-nav-h)+16px)]',
        notice.type === 'success'
          ? 'border-emerald-500/35 text-emerald-300'
          : 'border-red-500/45 text-red-300',
      ]"
    >
      <span class="py-2">{{ notice.text }}</span>
      <button
        type="button"
        aria-label="Close message"
        class="flex h-11 w-11 shrink-0 items-center justify-center text-white/65 hover:text-white cursor-pointer"
        @click="notice = null"
      >
        ✕
      </button>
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
