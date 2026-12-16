<script setup lang="ts">
import type {
  SitePayload,
  PrayerRequestRecord,
  ConnectInquiryRecord,
  MinistryItem,
  PastorItem,
  GalleryPhotoItem,
  MessageItem,
  ServiceScheduleItem,
} from '../../../shared/types/site'
import {
  ADMIN_ROLE_LABELS,
  type AdminRole,
  type AdminUserRecord,
  type AuthUser,
} from '../../../shared/types/admin'
import ImageUploadField from '../../components/admin/ImageUploadField.vue'
import AdminModal from '../../components/admin/AdminModal.vue'
import AdminConfirmModal from '../../components/admin/AdminConfirmModal.vue'
import AdminThemeToggle from '../../components/admin/AdminThemeToggle.vue'

useHead({
  title: 'Website System Admin | New Light City Church',
})

const { theme } = useAdminTheme()
const { openConfirm } = useConfirmDialog()

const { data: sessionData, refresh: refreshSession } = await useFetch<{
  authenticated: boolean
  user: AuthUser | null
}>('/api/admin/session')

const { data: siteData, refresh: refreshSite } = await useFetch<SitePayload>('/api/site')

const user = computed(() => sessionData.value?.user || null)
const isSystemAdmin = computed(() => user.value?.role === 'system_admin')

type WebsiteTab =
  | 'prayers'
  | 'inquiries'
  | 'settings'
  | 'messages'
  | 'media'
  | 'schedules'
  | 'users'

const activeTab = ref<WebsiteTab>('prayers')
const mediaSubTab = ref<'ministries' | 'pastors' | 'gallery'>('ministries')

const prayers = ref<PrayerRequestRecord[]>([])
const inquiries = ref<ConnectInquiryRecord[]>([])
const staffUsers = ref<AdminUserRecord[]>([])
const loadingSubmissions = ref(false)
const loadingUsers = ref(false)
const notice = ref<{ type: 'success' | 'error'; text: string } | null>(null)

function showNotice(type: 'success' | 'error', text: string) {
  notice.value = { type, text }
}

function extractError(err: unknown, fallback: string): string {
  return (err as { data?: { statusMessage?: string } })?.data?.statusMessage || fallback
}

// Site settings draft
const settingsDraft = reactive<Record<string, string>>({})
watch(
  () => siteData.value?.settings,
  (s) => {
    if (s) Object.assign(settingsDraft, s)
  },
  { immediate: true },
)

// Editable drafts for Ministries, Pastors, Gallery, Messages, Schedules
const ministryDrafts = ref<MinistryItem[]>([])
const pastorDrafts = ref<PastorItem[]>([])
const galleryDrafts = ref<GalleryPhotoItem[]>([])
const scheduleDrafts = ref<ServiceScheduleItem[]>([])

watch(
  () => siteData.value,
  (s) => {
    if (!s) return
    ministryDrafts.value = s.ministries.map((m) => ({ ...m }))
    pastorDrafts.value = s.pastors.map((p) => ({ ...p, bio: p.bio || '' }))
    galleryDrafts.value = s.gallery.map((g) => ({ ...g }))
    scheduleDrafts.value = s.schedules.map((sc) => ({ ...sc }))
  },
  { immediate: true },
)

// Modal toggles
const showAddMessageModal = ref(false)
const showAddMinistryModal = ref(false)
const showAddPastorModal = ref(false)
const showAddGalleryModal = ref(false)
const showCreateUserModal = ref(false)

// New Message form
const newMsg = reactive({
  category: 'Sunday Worship',
  title: '',
  description: '',
  thumbnailUrl: '/images/sermon-sunday.avif',
  thumbnailAlt: 'Sunday preaching',
  externalUrl: 'https://www.facebook.com/NewLightCityChurch/',
  videoEmbedUrl: '',
  speaker: '',
  preachedAt: '',
})
const editingMessage = ref<MessageItem | null>(null)

// New Ministry / Pastor / Gallery forms
const newMinistry = reactive({
  slug: '',
  title: '',
  description: '',
  imageUrl: '/images/cell-groups.jpg',
  imageAlt: '',
  isFeatured: false,
})

const newPastor = reactive({
  name: '',
  role: '',
  photoUrl: '/images/worship-pastor-gideon.avif',
  bio: '',
})

const newGallery = reactive({
  caption: '',
  imageUrl: '/images/community-leaders.avif',
  imageAlt: '',
  isFeatured: false,
})

// New Staff User form
const newUser = reactive({
  fullName: '',
  email: '',
  password: '',
  role: 'lifeclass_coordinator' as AdminRole,
})

const resetPasswordTarget = ref<AdminUserRecord | null>(null)
const resetPasswordValue = ref('')

async function loadSubmissions() {
  if (!isSystemAdmin.value || !import.meta.client) return
  loadingSubmissions.value = true
  try {
    const res = await $fetch<{
      prayers: PrayerRequestRecord[]
      inquiries: ConnectInquiryRecord[]
    }>('/api/admin/submissions')
    prayers.value = res.prayers
    inquiries.value = res.inquiries
  } catch (err) {
    showNotice('error', extractError(err, 'Unable to load submissions.'))
  } finally {
    loadingSubmissions.value = false
  }
}

async function loadStaffUsers() {
  if (!isSystemAdmin.value || !import.meta.client) return
  loadingUsers.value = true
  try {
    const res = await $fetch<{ users: AdminUserRecord[] }>('/api/admin/users')
    staffUsers.value = res.users
  } catch (err) {
    showNotice('error', extractError(err, 'Unable to load staff accounts.'))
  } finally {
    loadingUsers.value = false
  }
}

onMounted(async () => {
  if (!sessionData.value?.authenticated) {
    await navigateTo('/admin')
    return
  }
  if (isSystemAdmin.value) {
    await Promise.all([loadSubmissions(), loadStaffUsers()])
  }
})

async function logout() {
  await $fetch('/api/admin/logout', { method: 'POST' })
  await refreshSession()
  await navigateTo('/admin')
}

async function updateSubmissionStatus(type: 'prayers' | 'inquiries', id: number, status: string) {
  notice.value = null
  try {
    await $fetch(`/api/admin/submissions/${type}/${id}`, {
      method: 'PATCH',
      body: { status },
    })
    await loadSubmissions()
    showNotice('success', `Updated ${type === 'prayers' ? 'prayer request' : 'inquiry'} #${id} to ${status}.`)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to update status.'))
  }
}

async function saveSettings() {
  notice.value = null
  try {
    await $fetch('/api/admin/settings', {
      method: 'PUT',
      body: settingsDraft,
    })
    await refreshSite()
    showNotice('success', 'Website text and hero settings saved to MySQL.')
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to save settings.'))
  }
}

async function addMessage() {
  notice.value = null
  try {
    await $fetch('/api/admin/content/messages', {
      method: 'POST',
      body: {
        ...newMsg,
        videoEmbedUrl: newMsg.videoEmbedUrl.trim() || null,
        speaker: newMsg.speaker.trim() || null,
        preachedAt: newMsg.preachedAt.trim() || null,
      },
    })
    newMsg.title = ''
    newMsg.description = ''
    newMsg.videoEmbedUrl = ''
    newMsg.speaker = ''
    newMsg.preachedAt = ''
    showAddMessageModal.value = false
    await refreshSite()
    showNotice('success', 'Sermon / message added.')
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to add message.'))
  }
}

async function saveEditingMessage() {
  if (!editingMessage.value) return
  notice.value = null
  try {
    await $fetch(`/api/admin/content/messages/${editingMessage.value.id}`, {
      method: 'PUT',
      body: {
        category: editingMessage.value.category,
        title: editingMessage.value.title,
        description: editingMessage.value.description,
        thumbnailUrl: editingMessage.value.thumbnailUrl,
        thumbnailAlt: editingMessage.value.thumbnailAlt,
        externalUrl: editingMessage.value.externalUrl,
        videoEmbedUrl: editingMessage.value.videoEmbedUrl?.trim() || null,
        speaker: editingMessage.value.speaker?.trim() || null,
        preachedAt: editingMessage.value.preachedAt?.trim() || null,
      },
    })
    editingMessage.value = null
    await refreshSite()
    showNotice('success', 'Message updated.')
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to update message.'))
  }
}

async function saveMinistry(m: MinistryItem) {
  notice.value = null
  try {
    await $fetch(`/api/admin/content/ministries/${m.id}`, {
      method: 'PUT',
      body: {
        slug: m.slug,
        title: m.title,
        description: m.description,
        imageUrl: m.imageUrl,
        imageAlt: m.imageAlt,
        isFeatured: m.isFeatured,
        sortOrder: m.sortOrder,
      },
    })
    await refreshSite()
    showNotice('success', `Saved ministry "${m.title}".`)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to save ministry.'))
  }
}

async function addMinistry() {
  notice.value = null
  try {
    const slug =
      newMinistry.slug.trim() ||
      newMinistry.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    await $fetch('/api/admin/content/ministries', {
      method: 'POST',
      body: {
        ...newMinistry,
        slug,
        imageAlt: newMinistry.imageAlt.trim() || newMinistry.title,
      },
    })
    newMinistry.slug = ''
    newMinistry.title = ''
    newMinistry.description = ''
    newMinistry.imageAlt = ''
    newMinistry.isFeatured = false
    showAddMinistryModal.value = false
    await refreshSite()
    showNotice('success', 'New ministry added.')
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to add ministry.'))
  }
}

async function savePastor(p: PastorItem) {
  notice.value = null
  try {
    await $fetch(`/api/admin/content/pastors/${p.id}`, {
      method: 'PUT',
      body: {
        name: p.name,
        role: p.role,
        photoUrl: p.photoUrl,
        bio: p.bio || null,
        sortOrder: p.sortOrder,
      },
    })
    await refreshSite()
    showNotice('success', `Saved pastor "${p.name}".`)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to save pastor.'))
  }
}

async function addPastor() {
  notice.value = null
  try {
    await $fetch('/api/admin/content/pastors', {
      method: 'POST',
      body: {
        ...newPastor,
        bio: newPastor.bio.trim() || null,
      },
    })
    newPastor.name = ''
    newPastor.role = ''
    newPastor.bio = ''
    showAddPastorModal.value = false
    await refreshSite()
    showNotice('success', 'New pastor profile added.')
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to add pastor.'))
  }
}

async function saveGalleryPhoto(g: GalleryPhotoItem) {
  notice.value = null
  try {
    await $fetch(`/api/admin/content/gallery/${g.id}`, {
      method: 'PUT',
      body: {
        caption: g.caption,
        imageUrl: g.imageUrl,
        imageAlt: g.imageAlt,
        isFeatured: g.isFeatured,
        sortOrder: g.sortOrder,
      },
    })
    await refreshSite()
    showNotice('success', `Saved gallery photo "${g.caption}".`)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to save gallery photo.'))
  }
}

async function addGalleryPhoto() {
  notice.value = null
  try {
    await $fetch('/api/admin/content/gallery', {
      method: 'POST',
      body: {
        ...newGallery,
        imageAlt: newGallery.imageAlt.trim() || newGallery.caption,
      },
    })
    newGallery.caption = ''
    newGallery.imageAlt = ''
    newGallery.isFeatured = false
    showAddGalleryModal.value = false
    await refreshSite()
    showNotice('success', 'New gallery photo added.')
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to add gallery photo.'))
  }
}

async function saveSchedule(s: ServiceScheduleItem) {
  notice.value = null
  try {
    await $fetch(`/api/admin/content/schedules/${s.id}`, {
      method: 'PUT',
      body: {
        title: s.title,
        dayLabel: s.dayLabel,
        dayOfWeek: s.dayOfWeek,
        startTimes24h: s.startTimes24h,
        eventPillText: s.eventPillText,
        scheduleRightLine1: s.scheduleRightLine1,
        scheduleRightLine2: s.scheduleRightLine2,
        eventDescription: s.eventDescription,
        scheduleDescription: s.scheduleDescription,
        showInEvents: s.showInEvents,
        showInSchedule: s.showInSchedule,
        isCountdownTarget: s.isCountdownTarget,
      },
    })
    await refreshSite()
    showNotice('success', `Saved schedule "${s.title}".`)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to update schedule.'))
  }
}

async function deleteResource(resource: string, id: number, label: string) {
  const ok = await openConfirm({
    tone: 'danger',
    eyebrow: 'Website Content Deletion',
    title: 'Delete Website Item?',
    itemLabel: label,
    itemMeta: `Section: ${resource}`,
    description:
      'This will permanently remove this item from the live public New Light City website and MySQL database. This action cannot be undone.',
    confirmLabel: 'Yes, Delete Item',
  })
  if (!ok) return
  notice.value = null
  try {
    await $fetch(`/api/admin/content/${resource}/${id}`, { method: 'DELETE' })
    await refreshSite()
    showNotice('success', `Deleted "${label}".`)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to delete item.'))
  }
}

// Staff Users CRUD
async function createStaffUser() {
  notice.value = null
  try {
    await $fetch('/api/admin/users', {
      method: 'POST',
      body: {
        fullName: newUser.fullName,
        email: newUser.email,
        password: newUser.password,
        role: newUser.role,
      },
    })
    newUser.fullName = ''
    newUser.email = ''
    newUser.password = ''
    newUser.role = 'lifeclass_coordinator'
    showCreateUserModal.value = false
    await loadStaffUsers()
    showNotice('success', 'Staff account created.')
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to create staff account.'))
  }
}

async function updateStaffUser(id: number, patch: Record<string, unknown>, message: string) {
  notice.value = null
  try {
    await $fetch(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: patch,
    })
    await loadStaffUsers()
    showNotice('success', message)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to update staff account.'))
  }
}

async function submitPasswordReset() {
  if (!resetPasswordTarget.value) return
  if (resetPasswordValue.value.length < 8) {
    showNotice('error', 'New password must be at least 8 characters.')
    return
  }
  await updateStaffUser(
    resetPasswordTarget.value.id,
    { password: resetPasswordValue.value },
    `Updated password for ${resetPasswordTarget.value.fullName}.`,
  )
  resetPasswordTarget.value = null
  resetPasswordValue.value = ''
}

async function toggleStaffActive(u: AdminUserRecord) {
  if (u.isActive) {
    const ok = await openConfirm({
      tone: 'warning',
      eyebrow: 'Account Access Warning',
      title: `Deactivate ${u.fullName}?`,
      itemLabel: u.fullName,
      itemMeta: `${u.email} · ${ADMIN_ROLE_LABELS[u.role]}`,
      description:
        'This staff member will immediately lose access to their portal until reactivated by a System Admin.',
      confirmLabel: 'Deactivate Account',
    })
    if (!ok) return
  }
  await updateStaffUser(
    u.id,
    { isActive: !u.isActive },
    `${u.fullName} is now ${!u.isActive ? 'Active' : 'Deactivated'}.`,
  )
}

async function deleteStaffUser(u: AdminUserRecord) {
  const ok = await openConfirm({
    tone: 'danger',
    eyebrow: 'Permanent Staff Removal',
    title: `Delete staff account?`,
    itemLabel: u.fullName,
    itemMeta: `${u.email} · ${ADMIN_ROLE_LABELS[u.role]}`,
    description:
      'This permanently deletes this staff account and revokes all portal access. This action cannot be undone.',
    confirmLabel: 'Yes, Delete Account',
  })
  if (!ok) return
  notice.value = null
  try {
    await $fetch(`/api/admin/users/${u.id}`, { method: 'DELETE' })
    await loadStaffUsers()
    showNotice('success', `Removed account ${u.email}.`)
  } catch (err) {
    showNotice('error', extractError(err, 'Failed to delete staff user.'))
  }
}

function roleBadgeClass(role: AdminRole): string {
  if (role === 'system_admin') return 'border-brand/45 bg-brand/15 text-brand'
  if (role === 'lifeclass_admin') return 'border-amber-400/45 bg-amber-500/15 text-amber-300'
  if (role === 'lifeclass_coordinator') return 'border-sky-400/45 bg-sky-500/15 text-sky-300'
  return 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300'
}

const SETTING_GROUPS = [
  {
    title: 'Church Contact & Top Announcement Bar',
    fields: [
      { key: 'churchName', label: 'Church Name' },
      { key: 'announcementText', label: 'Announcement Bar Text' },
      { key: 'phoneDisplay', label: 'Phone Display' },
      { key: 'email', label: 'Church Email' },
      { key: 'addressLine1', label: 'Address Line 1' },
      { key: 'addressLine2', label: 'Address Line 2' },
      { key: 'facebookUrl', label: 'Facebook Page URL' },
    ],
  },
  {
    title: 'Hero Section Copy',
    fields: [
      { key: 'heroEyebrow', label: 'Hero Eyebrow' },
      { key: 'heroTitlePrefix', label: 'Hero Title Prefix (White)' },
      { key: 'heroTitleAccent', label: 'Hero Title Accent (Orange)' },
      { key: 'heroCopy', label: 'Hero Subtitle' },
    ],
  },
  {
    title: 'Editorial Section Headlines & Footer',
    fields: [
      { key: 'firstVisitHeadline', label: 'First Visit Headline' },
      { key: 'firstVisitLead', label: 'First Visit Lead' },
      { key: 'missionHeadlinePrefix', label: 'Mission Headline Prefix' },
      { key: 'missionHeadlineAccent', label: 'Mission Headline Accent' },
      { key: 'missionHeadlineSuffix', label: 'Mission Headline Suffix' },
      { key: 'ministriesHeadline', label: 'Ministries Headline' },
      { key: 'messagesHeadline', label: 'Sermons / Messages Headline' },
      { key: 'eventsHeadline', label: 'Events Headline' },
      { key: 'galleryHeadline', label: 'Gallery Headline' },
      { key: 'pastorsHeadline', label: 'Pastors Headline' },
      { key: 'pastorsQuote', label: 'Pastors Quote' },
      { key: 'scheduleHeadline', label: 'Service Schedule Headline' },
      { key: 'visitHeadline', label: 'Visit Us Headline' },
      { key: 'visitCopy', label: 'Visit Us Copy' },
      { key: 'connectHeadline', label: 'Connect Section Headline' },
      { key: 'footerTagline', label: 'Footer Tagline' },
      { key: 'footerMotto', label: 'Footer Motto' },
    ],
  },
]
</script>

<template>
  <div
    :data-admin-theme="theme"
    class="nlc-admin-shell min-h-screen bg-[#070707] text-white selection:bg-brand selection:text-ink"
  >
    <!-- Top Bar -->
    <header class="sticky top-0 z-30 border-b border-white/10 bg-[#090909]/95 backdrop-blur">
      <div class="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div class="flex items-center gap-3.5">
          <span class="nlc-admin-logo-wrap inline-flex shrink-0 items-center justify-center">
            <img src="/images/logo.avif" alt="NLC" class="h-9 w-9 object-contain" />
          </span>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-[4px] border border-brand/45 bg-brand/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand">
                Website System Admin
              </span>
              <span
                v-if="siteData?.dbConnected"
                class="rounded-[4px] border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-300"
              >
                MySQL Live
              </span>
            </div>
            <h1 class="mt-0.5 text-sm font-extrabold tracking-tight text-white sm:text-base">
              New Light City Church · Public CMS & Staff Governance
            </h1>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <div v-if="user" class="hidden text-right sm:block">
            <p class="text-xs font-extrabold text-white">{{ user.fullName }}</p>
            <p class="text-[11px] text-white/50">{{ user.email }}</p>
          </div>
          <AdminThemeToggle />
          <NuxtLink
            to="/"
            class="rounded-[4px] border border-white/15 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/80 transition hover:border-brand hover:text-brand"
          >
            ← View Website
          </NuxtLink>
          <button
            v-if="user"
            type="button"
            class="rounded-[4px] bg-white/10 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white transition hover:bg-red-500/80 cursor-pointer"
            @click="logout"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-[1320px] px-6 py-8">
      <!-- Access Denied Gate for non-system_admin roles -->
      <section
        v-if="user && !isSystemAdmin"
        class="mx-auto mt-10 max-w-lg rounded-[6px] border border-amber-500/35 bg-[#111111] p-8"
      >
        <p class="text-xs font-extrabold uppercase tracking-[0.2em] text-amber-300">
          Portal Restricted · 403
        </p>
        <h2 class="mt-2 text-2xl font-extrabold tracking-tight text-white">
          Website System Admin Only
        </h2>
        <p class="mt-3 text-sm leading-relaxed text-white/65">
          You are signed in as <strong class="text-white">{{ user.fullName }}</strong>
          ({{ ADMIN_ROLE_LABELS[user.role] }}). Public website content and staff user management
          are restricted exclusively to <strong class="text-brand">System Admin</strong> accounts.
        </p>
        <div class="mt-6 flex flex-wrap gap-3">
          <NuxtLink
            to="/admin/lifeclass"
            class="rounded-[4px] bg-brand px-5 py-3 text-xs font-extrabold uppercase tracking-[0.14em] text-ink transition hover:bg-brand-hover"
          >
            Go to LifeClass Portal →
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

      <!-- Authenticated System Admin Workspace -->
      <div v-else-if="isSystemAdmin">
        <!-- Navigation Tabs -->
        <nav class="mb-7 flex flex-wrap gap-2 border-b border-white/10 pb-4">
          <button
            v-for="tab in ([
              { id: 'prayers', label: `Prayer Requests (${prayers.length})` },
              { id: 'inquiries', label: `Connect & Visits (${inquiries.length})` },
              { id: 'settings', label: 'Text & Hero' },
              { id: 'messages', label: `Messages & Videos (${siteData?.messages.length || 0})` },
              { id: 'media', label: 'Ministries, Pastors & Gallery' },
              { id: 'schedules', label: `Schedule (${siteData?.schedules.length || 0})` },
              { id: 'users', label: `Staff Users (${staffUsers.length})` },
            ] as const)"
            :key="tab.id"
            type="button"
            :class="[
              'rounded-[4px] px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.13em] transition cursor-pointer',
              activeTab === tab.id
                ? 'bg-brand text-ink'
                : 'border border-white/10 bg-[#121212] text-white/75 hover:border-white/25 hover:text-white',
            ]"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </nav>

        <!-- Notice Banner -->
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

        <!-- TAB 1: PRAYER REQUESTS -->
        <section v-if="activeTab === 'prayers'" class="space-y-3">
          <p v-if="loadingSubmissions" class="text-sm text-white/60">Loading prayer requests...</p>
          <p
            v-else-if="prayers.length === 0"
            class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
          >
            No prayer requests submitted yet.
          </p>
          <article
            v-for="p in prayers"
            :key="p.id"
            class="flex flex-col justify-between gap-4 rounded-[6px] border border-white/10 bg-[#111111] p-5 sm:flex-row sm:items-start"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2.5">
                <span class="text-sm font-extrabold text-white">{{ p.name }}</span>
                <span v-if="p.email" class="text-xs text-white/50">{{ p.email }}</span>
                <span class="rounded-[4px] border border-brand/35 bg-brand/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-brand">
                  {{ p.status }}
                </span>
              </div>
              <p class="mt-2 whitespace-pre-line text-sm leading-relaxed text-white/80">
                {{ p.requestText }}
              </p>
            </div>
            <div class="flex shrink-0 gap-2">
              <button
                type="button"
                class="rounded-[4px] border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                @click="updateSubmissionStatus('prayers', p.id, 'prayed')"
              >
                Mark Prayed
              </button>
              <button
                type="button"
                class="rounded-[4px] border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/70 hover:bg-white/15 cursor-pointer"
                @click="updateSubmissionStatus('prayers', p.id, 'archived')"
              >
                Archive
              </button>
            </div>
          </article>
        </section>

        <!-- TAB 2: CONNECT & VISITS -->
        <section v-if="activeTab === 'inquiries'" class="space-y-3">
          <p
            v-if="inquiries.length === 0"
            class="rounded-[6px] border border-white/10 bg-[#111111] p-8 text-sm text-white/60"
          >
            No connect, ministry, or visit submissions yet.
          </p>
          <article
            v-for="item in inquiries"
            :key="item.id"
            class="flex flex-col justify-between gap-4 rounded-[6px] border border-white/10 bg-[#111111] p-5 sm:flex-row sm:items-start"
          >
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-[4px] border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
                  {{ item.inquiryType }}
                </span>
                <span class="text-sm font-extrabold">{{ item.name }}</span>
                <span class="rounded-[4px] border border-brand/35 bg-brand/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-brand">
                  {{ item.status }}
                </span>
              </div>
              <p class="text-xs text-white/55">
                {{ [item.email, item.phone, item.ministryInterest, item.preferredService].filter(Boolean).join(' · ') }}
              </p>
              <p v-if="item.notes" class="pt-1 text-sm text-white/80">{{ item.notes }}</p>
            </div>
            <div class="flex shrink-0 gap-2">
              <button
                type="button"
                class="rounded-[4px] border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                @click="updateSubmissionStatus('inquiries', item.id, 'contacted')"
              >
                Mark Contacted
              </button>
              <button
                type="button"
                class="rounded-[4px] border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/70 hover:bg-white/15 cursor-pointer"
                @click="updateSubmissionStatus('inquiries', item.id, 'archived')"
              >
                Archive
              </button>
            </div>
          </article>
        </section>

        <!-- TAB 3: TEXT & HERO SETTINGS -->
        <section v-if="activeTab === 'settings'" class="space-y-6">
          <form class="space-y-6" @submit.prevent="saveSettings">
            <!-- Hero Photo Upload -->
            <div class="rounded-[6px] border border-white/10 bg-[#111111] p-6">
              <p class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
                Hero Background Visual
              </p>
              <h2 class="mt-1 text-lg font-extrabold">Update Main Hero Photograph</h2>
              <div class="mt-4">
                <ImageUploadField
                  :model-value="settingsDraft.heroImageUrl || ''"
                  label="Hero Background Image URL"
                  placeholder="/images/hero-bg.jpg"
                  @update:model-value="settingsDraft.heroImageUrl = $event"
                />
              </div>
            </div>

            <!-- Copy Groups -->
            <div
              v-for="group in SETTING_GROUPS"
              :key="group.title"
              class="rounded-[6px] border border-white/10 bg-[#111111] p-6"
            >
              <h3 class="text-sm font-extrabold uppercase tracking-[0.14em] text-brand">
                {{ group.title }}
              </h3>
              <div class="mt-4 grid gap-4 md:grid-cols-2">
                <div v-for="field in group.fields" :key="field.key">
                  <label class="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                    {{ field.label }}
                  </label>
                  <input
                    v-model="settingsDraft[field.key]"
                    type="text"
                    class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div class="flex justify-end">
              <button
                type="submit"
                class="rounded-[4px] bg-brand px-7 py-3.5 text-xs font-extrabold uppercase tracking-[0.15em] text-ink transition hover:bg-brand-hover cursor-pointer"
              >
                Save Website Settings →
              </button>
            </div>
          </form>
        </section>

        <!-- TAB 4: MESSAGES & VIDEOS -->
        <section v-if="activeTab === 'messages'" class="space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
                Sermon Library
              </p>
              <h2 class="mt-0.5 text-lg font-extrabold text-white">
                Messages &amp; Videos ({{ siteData?.messages.length || 0 }})
              </h2>
            </div>
            <button
              type="button"
              class="rounded-[4px] bg-brand px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
              @click="showAddMessageModal = true"
            >
              + Add Sermon / Video
            </button>
          </div>

          <div class="grid gap-4 lg:grid-cols-2">
            <article
              v-for="m in siteData?.messages || []"
              :key="m.id"
              class="flex flex-wrap items-center justify-between gap-4 rounded-[6px] border border-white/10 bg-[#111111] p-4"
            >
              <div class="flex items-center gap-4">
                <img
                  :src="m.thumbnailUrl"
                  :alt="m.title"
                  class="h-14 w-22 rounded-[4px] border border-white/10 object-cover"
                />
                <div>
                  <p class="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand">
                    {{ m.category }}
                  </p>
                  <p class="text-sm font-extrabold text-white">{{ m.title }}</p>
                  <p class="text-xs text-white/50">
                    {{ m.videoEmbedUrl ? 'In-page video modal' : 'External Facebook link' }}
                  </p>
                </div>
              </div>
              <div class="flex gap-2">
                <button
                  type="button"
                  class="rounded-[4px] border border-white/15 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-white/80 hover:border-brand hover:text-brand cursor-pointer"
                  @click="editingMessage = { ...m }"
                >
                  Edit
                </button>
                <button
                  type="button"
                  class="rounded-[4px] border border-red-500/35 bg-red-500/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-red-300 hover:bg-red-500/25 cursor-pointer"
                  @click="deleteResource('messages', m.id, m.title)"
                >
                  Delete
                </button>
              </div>
            </article>
          </div>
        </section>

        <!-- TAB 5: MINISTRIES, PASTORS & GALLERY (TEXT + PICTURES) -->
        <section v-if="activeTab === 'media'" class="space-y-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap gap-2">
              <button
                v-for="sub in ([
                  { id: 'ministries', label: `Ministries (${ministryDrafts.length})` },
                  { id: 'pastors', label: `Pastors (${pastorDrafts.length})` },
                  { id: 'gallery', label: `Community Gallery (${galleryDrafts.length})` },
                ] as const)"
                :key="sub.id"
                type="button"
                :class="[
                  'rounded-[4px] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] transition cursor-pointer',
                  mediaSubTab === sub.id
                    ? 'border border-brand bg-brand/20 text-brand'
                    : 'border border-white/15 bg-[#111111] text-white/70 hover:text-white',
                ]"
                @click="mediaSubTab = sub.id"
              >
                {{ sub.label }}
              </button>
            </div>

            <button
              v-if="mediaSubTab === 'ministries'"
              type="button"
              class="rounded-[4px] bg-brand px-4 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
              @click="showAddMinistryModal = true"
            >
              + Add Ministry
            </button>
            <button
              v-else-if="mediaSubTab === 'pastors'"
              type="button"
              class="rounded-[4px] bg-brand px-4 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
              @click="showAddPastorModal = true"
            >
              + Add Pastor
            </button>
            <button
              v-else
              type="button"
              class="rounded-[4px] bg-brand px-4 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
              @click="showAddGalleryModal = true"
            >
              + Add Gallery Photo
            </button>
          </div>

          <!-- MINISTRIES -->
          <div v-if="mediaSubTab === 'ministries'" class="space-y-5">
            <div
              v-for="m in ministryDrafts"
              :key="m.id"
              class="space-y-4 rounded-[6px] border border-white/10 bg-[#111111] p-5"
            >
              <div class="grid gap-4 md:grid-cols-2">
                <div>
                  <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                    Ministry Title
                  </label>
                  <input
                    v-model="m.title"
                    type="text"
                    class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                    Slug
                  </label>
                  <input
                    v-model="m.slug"
                    type="text"
                    class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                  Description
                </label>
                <textarea
                  v-model="m.description"
                  rows="2"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </div>
              <ImageUploadField v-model="m.imageUrl" label="Ministry Photo" />
              <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label class="flex items-center gap-2 text-xs text-white/75">
                  <input v-model="m.isFeatured" type="checkbox" class="accent-brand" />
                  Featured Ministry
                </label>
                <div class="flex gap-2">
                  <button
                    type="button"
                    class="rounded-[4px] bg-brand px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
                    @click="saveMinistry(m)"
                  >
                    Save Ministry
                  </button>
                  <button
                    type="button"
                    class="rounded-[4px] border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-300 hover:bg-red-500/25 cursor-pointer"
                    @click="deleteResource('ministries', m.id, m.title)"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- PASTORS -->
          <div v-if="mediaSubTab === 'pastors'" class="space-y-5">
            <div
              v-for="p in pastorDrafts"
              :key="p.id"
              class="space-y-4 rounded-[6px] border border-white/10 bg-[#111111] p-5"
            >
              <div class="grid gap-4 md:grid-cols-2">
                <div>
                  <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                    Pastor Name
                  </label>
                  <input
                    v-model="p.name"
                    type="text"
                    class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                    Role / Title
                  </label>
                  <input
                    v-model="p.role"
                    type="text"
                    class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
                  Biography
                </label>
                <textarea
                  v-model="p.bio"
                  rows="2"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </div>
              <ImageUploadField v-model="p.photoUrl" label="Pastor Portrait" />
              <div class="flex justify-end gap-2">
                <button
                  type="button"
                  class="rounded-[4px] bg-brand px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
                  @click="savePastor(p)"
                >
                  Save Pastor
                </button>
                <button
                  type="button"
                  class="rounded-[4px] border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-300 hover:bg-red-500/25 cursor-pointer"
                  @click="deleteResource('pastors', p.id, p.name)"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>

          <!-- GALLERY -->
          <div v-if="mediaSubTab === 'gallery'" class="space-y-5">
            <div class="grid gap-5 md:grid-cols-2">
              <div
                v-for="g in galleryDrafts"
                :key="g.id"
                class="space-y-3.5 rounded-[6px] border border-white/10 bg-[#111111] p-5"
              >
                <input
                  v-model="g.caption"
                  type="text"
                  placeholder="Caption"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm font-bold text-white"
                />
                <input
                  v-model="g.imageAlt"
                  type="text"
                  placeholder="Alt description"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white/80"
                />
                <ImageUploadField v-model="g.imageUrl" label="Community Photo" />
                <div class="flex items-center justify-between pt-1">
                  <label class="flex items-center gap-2 text-xs text-white/75">
                    <input v-model="g.isFeatured" type="checkbox" class="accent-brand" />
                    Featured
                  </label>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      class="rounded-[4px] bg-brand px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
                      @click="saveGalleryPhoto(g)"
                    >
                      Save Photo
                    </button>
                    <button
                      type="button"
                      class="rounded-[4px] border border-red-500/35 bg-red-500/10 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-300 hover:bg-red-500/25 cursor-pointer"
                      @click="deleteResource('gallery', g.id, g.caption)"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- TAB 6: SERVICE SCHEDULE -->
        <section v-if="activeTab === 'schedules'" class="space-y-4">
          <article
            v-for="s in scheduleDrafts"
            :key="s.id"
            class="space-y-4 rounded-[6px] border border-white/10 bg-[#111111] p-5"
          >
            <div class="grid gap-3 md:grid-cols-3">
              <div>
                <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/55">
                  Gathering Title
                </label>
                <input
                  v-model="s.title"
                  type="text"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm font-bold text-white"
                />
              </div>
              <div>
                <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/55">
                  Day Label
                </label>
                <input
                  v-model="s.dayLabel"
                  type="text"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/55">
                  Time Pill / Label
                </label>
                <input
                  v-model="s.eventPillText"
                  type="text"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div class="grid gap-3 md:grid-cols-2">
              <div>
                <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/55">
                  Event Description
                </label>
                <textarea
                  v-model="s.eventDescription"
                  rows="2"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label class="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-white/55">
                  Schedule Card Description
                </label>
                <textarea
                  v-model="s.scheduleDescription"
                  rows="2"
                  class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-4">
              <div class="flex flex-wrap gap-4 text-xs text-white/75">
                <label class="flex items-center gap-1.5">
                  <input v-model="s.showInEvents" type="checkbox" class="accent-brand" />
                  Show in Events
                </label>
                <label class="flex items-center gap-1.5">
                  <input v-model="s.showInSchedule" type="checkbox" class="accent-brand" />
                  Show in Schedule
                </label>
                <label class="flex items-center gap-1.5">
                  <input v-model="s.isCountdownTarget" type="checkbox" class="accent-brand" />
                  Hero Countdown Target
                </label>
              </div>
              <button
                type="button"
                class="rounded-[4px] bg-brand px-4 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
                @click="saveSchedule(s)"
              >
                Save Schedule
              </button>
            </div>
          </article>
        </section>

        <!-- TAB 7: STAFF USERS & ROLES -->
        <section v-if="activeTab === 'users'" class="space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p class="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand">
                Access Governance
              </p>
              <h2 class="mt-0.5 text-lg font-extrabold text-white">
                Staff Accounts &amp; Roles ({{ staffUsers.length }})
              </h2>
              <p class="mt-0.5 text-xs text-white/55">
                Provision and manage accounts for System Admin, LifeClass Admin, Coordinator, and
                Pastor portals.
              </p>
            </div>
            <button
              type="button"
              class="rounded-[4px] bg-brand px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
              @click="showCreateUserModal = true"
            >
              + Create Staff Account
            </button>
          </div>

          <p v-if="loadingUsers" class="text-sm text-white/60">Loading staff accounts...</p>

          <div v-else class="grid gap-3.5 lg:grid-cols-2">
            <article
              v-for="u in staffUsers"
              :key="u.id"
              class="flex flex-col justify-between gap-4 rounded-[6px] border border-white/10 bg-[#111111] p-5"
            >
              <div>
                <div class="flex flex-wrap items-center gap-2">
                  <h4 class="text-sm font-extrabold text-white">{{ u.fullName }}</h4>
                  <span
                    :class="[
                      'rounded-[4px] border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em]',
                      roleBadgeClass(u.role),
                    ]"
                  >
                    {{ ADMIN_ROLE_LABELS[u.role] }}
                  </span>
                  <span
                    v-if="!u.isActive"
                    class="rounded-[4px] border border-red-500/35 bg-red-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-red-300"
                  >
                    Deactivated
                  </span>
                  <span
                    v-if="user && u.id === user.id"
                    class="rounded-[4px] bg-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-white/70"
                  >
                    You
                  </span>
                </div>
                <p class="mt-1 text-xs text-white/55">{{ u.email }}</p>
              </div>

              <div
                v-if="user && u.id !== user.id"
                class="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5"
              >
                <select
                  :value="u.role"
                  class="rounded-[4px] border border-white/15 bg-black/60 px-2.5 py-1.5 text-[11px] font-bold text-white"
                  @change="
                    updateStaffUser(
                      u.id,
                      { role: ($event.target as HTMLSelectElement).value },
                      `Changed ${u.fullName}'s role.`,
                    )
                  "
                >
                  <option value="system_admin">System Admin</option>
                  <option value="lifeclass_admin">LifeClass Admin</option>
                  <option value="lifeclass_coordinator">Coordinator</option>
                  <option value="pastor">Pastor</option>
                </select>

                <button
                  type="button"
                  class="rounded-[4px] border border-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white/80 hover:border-brand hover:text-brand cursor-pointer"
                  @click="toggleStaffActive(u)"
                >
                  {{ u.isActive ? 'Deactivate' : 'Activate' }}
                </button>

                <button
                  type="button"
                  class="rounded-[4px] border border-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white/80 hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                  @click="
                    resetPasswordTarget = u;
                    resetPasswordValue = ''
                  "
                >
                  Reset Password
                </button>

                <button
                  type="button"
                  class="ml-auto rounded-[4px] border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-bold text-red-300 hover:bg-red-500/25 cursor-pointer"
                  @click="deleteStaffUser(u)"
                >
                  Delete
                </button>
              </div>
            </article>
          </div>
        </section>
      </div>
    </main>

    <!-- WEBSITE CMS MODALS -->
    <AdminModal
      :open="showAddMessageModal"
      eyebrow="Sermon Library"
      title="Add Sermon / Video Message"
      size="lg"
      @close="showAddMessageModal = false"
    >
      <form id="add-message-form" class="space-y-3.5" @submit.prevent="addMessage">
        <div class="grid gap-3 sm:grid-cols-2">
          <input
            v-model="newMsg.category"
            type="text"
            placeholder="Category (e.g. Sunday Worship)"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
          />
          <input
            v-model="newMsg.title"
            type="text"
            placeholder="Message title *"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <textarea
          v-model="newMsg.description"
          rows="3"
          placeholder="Short message summary *"
          required
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
        />
        <ImageUploadField
          v-model="newMsg.thumbnailUrl"
          label="Thumbnail Image"
          placeholder="/images/sermon-sunday.avif"
        />
        <div class="grid gap-3 sm:grid-cols-2">
          <input
            v-model="newMsg.speaker"
            type="text"
            placeholder="Speaker (optional)"
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
          />
          <input
            v-model="newMsg.preachedAt"
            type="text"
            placeholder="Date (e.g. Nov 2026)"
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <input
          v-model="newMsg.externalUrl"
          type="url"
          placeholder="Facebook / Watch Link *"
          required
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
        />
        <input
          v-model="newMsg.videoEmbedUrl"
          type="url"
          placeholder="Optional YouTube Embed or .mp4 URL (plays in modal)"
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
        />
      </form>
      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="showAddMessageModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="add-message-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Add Message →
        </button>
      </template>
    </AdminModal>

    <AdminModal
      :open="Boolean(editingMessage)"
      :eyebrow="editingMessage ? `Editing Message #${editingMessage.id}` : 'Edit Message'"
      :title="editingMessage?.title || 'Edit Message'"
      size="lg"
      @close="editingMessage = null"
    >
      <form
        v-if="editingMessage"
        id="edit-message-form"
        class="space-y-3.5"
        @submit.prevent="saveEditingMessage"
      >
        <div class="grid gap-3 sm:grid-cols-2">
          <input
            v-model="editingMessage.category"
            type="text"
            required
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
          />
          <input
            v-model="editingMessage.title"
            type="text"
            required
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
          />
        </div>
        <textarea
          v-model="editingMessage.description"
          rows="3"
          required
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
        />
        <ImageUploadField v-model="editingMessage.thumbnailUrl" label="Thumbnail Image" />
        <input
          v-model="editingMessage.externalUrl"
          type="url"
          required
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-sm text-white"
        />
      </form>
      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white cursor-pointer"
          @click="editingMessage = null"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="edit-message-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Save Message Changes
        </button>
      </template>
    </AdminModal>

    <AdminModal
      :open="showAddMinistryModal"
      eyebrow="Website Ministries"
      title="Add New Ministry"
      size="lg"
      @close="showAddMinistryModal = false"
    >
      <form id="add-ministry-form" class="space-y-4" @submit.prevent="addMinistry">
        <div class="grid gap-3 sm:grid-cols-2">
          <input
            v-model="newMinistry.title"
            type="text"
            placeholder="Ministry Title *"
            required
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
          <input
            v-model="newMinistry.slug"
            type="text"
            placeholder="Slug (auto-generated if blank)"
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
        </div>
        <textarea
          v-model="newMinistry.description"
          rows="3"
          placeholder="Ministry description *"
          required
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
        />
        <ImageUploadField v-model="newMinistry.imageUrl" label="Ministry Photo" />
      </form>
      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase text-white/80 hover:text-white cursor-pointer"
          @click="showAddMinistryModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="add-ministry-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Create Ministry →
        </button>
      </template>
    </AdminModal>

    <AdminModal
      :open="showAddPastorModal"
      eyebrow="Church Leadership"
      title="Add Pastor Profile"
      size="lg"
      @close="showAddPastorModal = false"
    >
      <form id="add-pastor-form" class="space-y-4" @submit.prevent="addPastor">
        <div class="grid gap-3 sm:grid-cols-2">
          <input
            v-model="newPastor.name"
            type="text"
            placeholder="Full Name *"
            required
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
          <input
            v-model="newPastor.role"
            type="text"
            placeholder="Role (e.g. Associate Pastor) *"
            required
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
        </div>
        <textarea
          v-model="newPastor.bio"
          rows="3"
          placeholder="Short biography (optional)"
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
        />
        <ImageUploadField v-model="newPastor.photoUrl" label="Pastor Portrait" />
      </form>
      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase text-white/80 hover:text-white cursor-pointer"
          @click="showAddPastorModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="add-pastor-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Add Pastor →
        </button>
      </template>
    </AdminModal>

    <AdminModal
      :open="showAddGalleryModal"
      eyebrow="Community Gallery"
      title="Add Gallery Photo"
      size="lg"
      @close="showAddGalleryModal = false"
    >
      <form id="add-gallery-form" class="space-y-4" @submit.prevent="addGalleryPhoto">
        <div class="grid gap-3 sm:grid-cols-2">
          <input
            v-model="newGallery.caption"
            type="text"
            placeholder="Photo Caption *"
            required
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
          <input
            v-model="newGallery.imageAlt"
            type="text"
            placeholder="Image Alt Text"
            class="rounded-[4px] border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
          />
        </div>
        <ImageUploadField v-model="newGallery.imageUrl" label="Gallery Image" />
      </form>
      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase text-white/80 hover:text-white cursor-pointer"
          @click="showAddGalleryModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="add-gallery-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Add Gallery Photo →
        </button>
      </template>
    </AdminModal>

    <AdminModal
      :open="showCreateUserModal"
      eyebrow="Access Governance"
      title="Create Staff Account"
      subtitle="Provision an account for System Admin, LifeClass Admin, Coordinator, or Pastor."
      size="md"
      @close="showCreateUserModal = false"
    >
      <form id="create-user-form" class="space-y-4" @submit.prevent="createStaffUser">
        <div>
          <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
            Full Name *
          </label>
          <input
            v-model="newUser.fullName"
            type="text"
            placeholder="e.g. Ptr. Daniel Cruz"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
            Email Address *
          </label>
          <input
            v-model="newUser.email"
            type="email"
            placeholder="staff@newlightcity.org"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
            Initial Password (min. 8 chars) *
          </label>
          <input
            v-model="newUser.password"
            type="password"
            minlength="8"
            placeholder="Strong password"
            required
            class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label class="mb-1 block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
            Assigned Role *
          </label>
          <select
            v-model="newUser.role"
            class="w-full rounded-[4px] border border-white/15 bg-[#0a0a0a] px-3.5 py-2.5 text-sm text-white"
          >
            <option value="system_admin">System Admin — Website CMS &amp; Users</option>
            <option value="lifeclass_admin">LifeClass Admin — Full LifeClass Control</option>
            <option value="lifeclass_coordinator">Coordinator — Students, Attendance &amp; Activities</option>
            <option value="pastor">Pastor — LifeClass Oversight &amp; Pastoral Notes</option>
          </select>
        </div>
      </form>
      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase text-white/80 hover:text-white cursor-pointer"
          @click="showCreateUserModal = false"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="create-user-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.13em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Create Account →
        </button>
      </template>
    </AdminModal>

    <AdminModal
      :open="Boolean(resetPasswordTarget)"
      eyebrow="Staff Security"
      :title="resetPasswordTarget ? `Reset Password: ${resetPasswordTarget.fullName}` : 'Reset Password'"
      :subtitle="resetPasswordTarget?.email || ''"
      size="sm"
      @close="resetPasswordTarget = null"
    >
      <form id="reset-password-form" class="space-y-3" @submit.prevent="submitPasswordReset">
        <label class="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/60">
          New Password (min. 8 characters) *
        </label>
        <input
          v-model="resetPasswordValue"
          type="password"
          minlength="8"
          required
          placeholder="Enter strong new password"
          class="w-full rounded-[4px] border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white"
        />
      </form>
      <template #footer>
        <button
          type="button"
          class="rounded-[4px] border border-white/15 px-4 py-2 text-xs font-extrabold uppercase text-white/80 hover:text-white cursor-pointer"
          @click="resetPasswordTarget = null"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="reset-password-form"
          class="rounded-[4px] bg-brand px-5 py-2 text-xs font-extrabold uppercase tracking-[0.12em] text-ink hover:bg-brand-hover cursor-pointer"
        >
          Save New Password
        </button>
      </template>
    </AdminModal>

    <!-- Global Theme-Aware Confirmation Modal -->
    <AdminConfirmModal />
  </div>
</template>
