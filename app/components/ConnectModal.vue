<script setup lang="ts">
import type { MinistryItem, ServiceScheduleItem } from '../../shared/types/site'

export type ConnectModalMode = 'connect' | 'ministry' | 'visit'

const props = defineProps<{
  open: boolean
  mode: ConnectModalMode
  initialMinistry?: string
  ministries: MinistryItem[]
  schedules: ServiceScheduleItem[]
}>()

const emit = defineEmits<{
  close: []
}>()

const activeMode = ref<ConnectModalMode>(props.mode)
const name = ref('')
const email = ref('')
const phone = ref('')
const ministryInterest = ref(props.initialMinistry || '')
const preferredService = ref('Sunday Worship · 8:00 AM')
const notes = ref('')
const submitting = ref(false)
const feedback = ref<{ type: 'success' | 'error'; text: string } | null>(null)

watch(
  () => [props.open, props.mode, props.initialMinistry] as const,
  ([isOpen, newMode, newMin]) => {
    if (isOpen) {
      activeMode.value = newMode
      ministryInterest.value = newMin || ''
      feedback.value = null
    }
    if (import.meta.client) {
      document.body.classList.toggle('modal-open', isOpen)
    }
  },
)

const headingMap: Record<ConnectModalMode, { eyebrow: string; title: string; subtitle: string }> = {
  connect: {
    eyebrow: 'Get Connected',
    title: 'Find your church family.',
    subtitle: 'Join a Cell Group, get mentored, or take your next step with us.',
  },
  ministry: {
    eyebrow: 'Serve With Us',
    title: 'Join a ministry team.',
    subtitle: 'Use your gifts to serve our church and community in Bustos, Bulacan.',
  },
  visit: {
    eyebrow: 'Plan Your Visit',
    title: 'We’ll save you a seat.',
    subtitle: 'Let our welcome team know when you plan to visit so we can greet you personally.',
  },
}

async function handleSubmit() {
  feedback.value = null
  if (!name.value.trim()) {
    feedback.value = { type: 'error', text: 'Please enter your name.' }
    return
  }

  submitting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/connect', {
      method: 'POST',
      body: {
        inquiryType: activeMode.value,
        name: name.value.trim(),
        email: email.value.trim() || undefined,
        phone: phone.value.trim() || undefined,
        ministryInterest: activeMode.value === 'ministry' ? ministryInterest.value : undefined,
        preferredService: activeMode.value === 'visit' ? preferredService.value : undefined,
        notes: notes.value.trim() || undefined,
      },
    })
    feedback.value = { type: 'success', text: res.message }
    name.value = ''
    email.value = ''
    phone.value = ''
    notes.value = ''
  } catch (err: unknown) {
    const msg =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Unable to submit right now. Please check database configuration.'
    feedback.value = { type: 'error', text: msg }
  } finally {
    submitting.value = false
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) {
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  if (import.meta.client) document.body.classList.remove('modal-open')
})
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        role="dialog"
        aria-modal="true"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        @click.self="emit('close')"
      >
        <div
          class="relative max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-[6px] border border-ink/12 bg-paper p-7 text-ink shadow-2xl sm:p-9"
        >
          <div class="absolute left-0 right-0 top-0 h-[3px] bg-brand" aria-hidden="true" />

          <button
            type="button"
            aria-label="Close"
            class="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-[4px] border border-ink/15 text-xl leading-none text-ink transition hover:border-ink hover:bg-ink hover:text-white cursor-pointer"
            @click="emit('close')"
          >
            &times;
          </button>

          <!-- Sharp Rectangular Mode Switcher Tabs -->
          <div class="mb-6 flex flex-wrap gap-2 pr-10">
            <button
              v-for="tab in (['connect', 'ministry', 'visit'] as const)"
              :key="tab"
              type="button"
              :class="[
                'rounded-[4px] border px-3.5 py-2 text-[0.7rem] font-extrabold uppercase tracking-[0.14em] transition cursor-pointer',
                activeMode === tab
                  ? 'border-ink bg-ink text-white'
                  : 'border-ink/15 bg-white text-ink/70 hover:border-ink/40 hover:text-ink',
              ]"
              @click="activeMode = tab"
            >
              {{ tab === 'connect' ? 'Get Connected' : tab === 'ministry' ? 'Join Ministry' : 'Plan a Visit' }}
            </button>
          </div>

          <p class="nlc-eyebrow text-brand">
            {{ headingMap[activeMode].eyebrow }}
          </p>
          <h3 class="mt-2 text-3xl font-extrabold tracking-[-0.035em] text-ink">
            {{ headingMap[activeMode].title }}
          </h3>
          <p class="mt-2 text-[0.94rem] leading-relaxed text-muted">
            {{ headingMap[activeMode].subtitle }}
          </p>

          <form class="mt-6 space-y-3.5" @submit.prevent="handleSubmit">
            <input
              v-model="name"
              type="text"
              placeholder="Your full name *"
              required
              class="w-full rounded-[4px] border border-ink/18 bg-white px-4 py-3 text-[0.94rem] focus:border-brand focus:outline-none"
            />

            <div class="grid gap-3.5 sm:grid-cols-2">
              <input
                v-model="email"
                type="email"
                placeholder="Email address"
                class="w-full rounded-[4px] border border-ink/18 bg-white px-4 py-3 text-[0.94rem] focus:border-brand focus:outline-none"
              />
              <input
                v-model="phone"
                type="tel"
                placeholder="Mobile number"
                class="w-full rounded-[4px] border border-ink/18 bg-white px-4 py-3 text-[0.94rem] focus:border-brand focus:outline-none"
              />
            </div>

            <div v-if="activeMode === 'ministry'">
              <label class="mb-1.5 block text-[0.7rem] font-extrabold uppercase tracking-[0.16em] text-muted">
                Ministry of Interest
              </label>
              <select
                v-model="ministryInterest"
                class="w-full rounded-[4px] border border-ink/18 bg-white px-4 py-3 text-[0.94rem] focus:border-brand focus:outline-none"
              >
                <option value="">Choose a ministry...</option>
                <option v-for="m in ministries" :key="m.id" :value="m.title">
                  {{ m.title }}
                </option>
              </select>
            </div>

            <div v-if="activeMode === 'visit'">
              <label class="mb-1.5 block text-[0.7rem] font-extrabold uppercase tracking-[0.16em] text-muted">
                Which gathering will you attend?
              </label>
              <select
                v-model="preferredService"
                class="w-full rounded-[4px] border border-ink/18 bg-white px-4 py-3 text-[0.94rem] focus:border-brand focus:outline-none"
              >
                <option value="Sunday Worship · 8:00 AM">Sunday Worship · 8:00 AM</option>
                <option value="Sunday Worship · 2:00 PM">Sunday Worship · 2:00 PM</option>
                <option value="All Leaders Training · Wed 7:00 PM">All Leaders Training · Wed 7:00 PM</option>
                <option value="School of Leaders · Fri 7:00 PM">School of Leaders · Fri 7:00 PM</option>
              </select>
            </div>

            <textarea
              v-model="notes"
              rows="3"
              placeholder="Anything else you'd like us to know? (e.g. bringing kids, questions)"
              class="w-full resize-y rounded-[4px] border border-ink/18 bg-white px-4 py-3 text-[0.94rem] focus:border-brand focus:outline-none"
            />

            <button
              type="submit"
              :disabled="submitting"
              class="nlc-btn nlc-btn-primary-darkhover w-full"
            >
              <span>{{ submitting ? 'Submitting...' : 'Submit' }}</span>
              <span v-if="!submitting" class="nlc-arrow" aria-hidden="true">→</span>
            </button>

            <div
              v-if="feedback"
              :class="[
                'rounded-[4px] px-4 py-3 text-sm font-semibold',
                feedback.type === 'success'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border border-red-200 bg-red-50 text-red-800',
              ]"
            >
              {{ feedback.text }}
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
