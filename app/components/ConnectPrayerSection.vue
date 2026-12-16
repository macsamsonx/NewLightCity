<script setup lang="ts">
import type { SiteSettingsMap } from '../../shared/types/site'

const props = defineProps<{
  settings: SiteSettingsMap
}>()

const emit = defineEmits<{
  openConnect: []
}>()

const prayerName = ref('')
const prayerEmail = ref('')
const prayerRequest = ref('')
const submitting = ref(false)
const feedback = ref<{ type: 'success' | 'error'; text: string } | null>(null)

async function submitPrayer() {
  feedback.value = null
  const name = prayerName.value.trim()
  const requestText = prayerRequest.value.trim()
  const email = prayerEmail.value.trim()

  if (!name || !requestText) {
    feedback.value = {
      type: 'error',
      text: 'Please enter your name and your prayer request.',
    }
    return
  }

  submitting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/prayers', {
      method: 'POST',
      body: {
        name,
        email: email || undefined,
        requestText,
      },
    })
    feedback.value = {
      type: 'success',
      text: res.message || 'Your prayer request has been received.',
    }
    prayerName.value = ''
    prayerEmail.value = ''
    prayerRequest.value = ''
  } catch (err: unknown) {
    const msg =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Unable to send right now. Please try again.'
    feedback.value = { type: 'error', text: msg }
  } finally {
    submitting.value = false
  }
}

const mailtoFallback = computed(() => {
  const subject = encodeURIComponent(`Prayer Request from ${prayerName.value || 'Visitor'}`)
  const body = encodeURIComponent(
    `Name: ${prayerName.value}\n\nPrayer Request:\n${prayerRequest.value}`,
  )
  return `mailto:${props.settings.email}?subject=${subject}&body=${body}`
})
</script>

<template>
  <section id="connect" class="nlc-grain bg-cream py-24 text-ink sm:py-32">
    <div class="mx-auto max-w-[1340px] px-5 sm:px-8">
      <!-- Editorial Section Numbering + Thin Animated Orange Line -->
      <div class="nlc-reveal mb-12 flex items-center gap-4">
        <span class="text-xs font-extrabold tracking-[0.2em] text-brand">10</span>
        <span class="nlc-line-x h-[1px] w-16 bg-brand" aria-hidden="true" />
        <span class="nlc-eyebrow text-muted">{{ settings.connectEyebrow }}</span>
      </div>

      <div class="nlc-reveal max-w-[780px]">
        <h2 class="nlc-section-title text-ink">
          {{ settings.connectHeadline }}
        </h2>
      </div>

      <div class="nlc-reveal mt-14 grid gap-6 lg:grid-cols-2 lg:gap-8">
        <!-- Left Obsidian Next-Steps Studio Card -->
        <div
          class="relative flex flex-col justify-between overflow-hidden rounded-[6px] border border-ink bg-ink p-9 text-white sm:p-11"
        >
          <div class="absolute left-0 right-0 top-0 h-[3px] bg-brand" aria-hidden="true" />

          <div>
            <p class="nlc-eyebrow text-brand">
              Get connected
            </p>
            <h3 class="mt-3 text-3xl font-extrabold tracking-[-0.035em] text-white sm:text-4xl">
              Join a group. Serve. Grow.
            </h3>
            <p class="mt-4 max-w-[450px] text-[1rem] leading-[1.68] text-white/68">
              Build relationships, discover your gifts, and become part of what God is doing through
              New Light City Church.
            </p>

            <!-- Structured Involvement Index -->
            <div class="mt-8 grid grid-cols-2 gap-3 border-t border-white/12 pt-6 text-xs font-bold uppercase tracking-[0.14em] text-white/78">
              <div class="flex items-center gap-2"><span class="h-1.5 w-1.5 bg-brand" />Cell Groups</div>
              <div class="flex items-center gap-2"><span class="h-1.5 w-1.5 bg-brand" />Volunteer Teams</div>
              <div class="flex items-center gap-2"><span class="h-1.5 w-1.5 bg-brand" />School of Leaders</div>
              <div class="flex items-center gap-2"><span class="h-1.5 w-1.5 bg-brand" />Kids &amp; Youth</div>
            </div>
          </div>

          <div class="mt-10">
            <button
              type="button"
              class="nlc-btn nlc-btn-primary"
              @click="emit('openConnect')"
            >
              <span>Start Here</span>
              <span class="nlc-arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        <!-- Right Architectural Paper Prayer Form Card -->
        <div class="rounded-[6px] border border-ink/12 bg-white p-9 text-ink sm:p-11">
          <p class="nlc-eyebrow text-brand">
            Need prayer?
          </p>
          <h3 class="mt-3 text-3xl font-extrabold tracking-[-0.035em] text-ink sm:text-4xl">
            You do not have to carry it alone.
          </h3>
          <p class="mt-3 text-[0.96rem] leading-[1.65] text-muted">
            Share your prayer request with our team. Every request is received confidentially by our
            pastors and prayer leaders.
          </p>

          <form class="mt-7 space-y-4" @submit.prevent="submitPrayer">
            <div class="grid gap-3.5 sm:grid-cols-2">
              <input
                id="prayerName"
                v-model="prayerName"
                type="text"
                placeholder="Your name"
                required
                class="w-full rounded-[4px] border border-ink/18 bg-paper px-4 py-3.5 text-[0.94rem] text-ink placeholder:text-muted/70 focus:border-brand focus:bg-white focus:outline-none"
              />
              <input
                id="prayerEmail"
                v-model="prayerEmail"
                type="email"
                placeholder="Email (optional)"
                class="w-full rounded-[4px] border border-ink/18 bg-paper px-4 py-3.5 text-[0.94rem] text-ink placeholder:text-muted/70 focus:border-brand focus:bg-white focus:outline-none"
              />
            </div>

            <textarea
              id="prayerRequest"
              v-model="prayerRequest"
              rows="4"
              placeholder="How can we pray for you?"
              required
              class="w-full resize-y rounded-[4px] border border-ink/18 bg-paper px-4 py-3.5 text-[0.94rem] text-ink placeholder:text-muted/70 focus:border-brand focus:bg-white focus:outline-none"
            />

            <button
              id="sendPrayer"
              type="submit"
              :disabled="submitting"
              class="nlc-btn nlc-btn-primary-darkhover w-full"
            >
              <span>{{ submitting ? 'Sending Request...' : 'Send Prayer Request' }}</span>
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
              <p>{{ feedback.text }}</p>
              <a
                v-if="feedback.type === 'error'"
                :href="mailtoFallback"
                class="mt-1 inline-block font-bold underline"
              >
                Or send via your email app instead →
              </a>
            </div>
          </form>
        </div>
      </div>
    </div>
  </section>
</template>
