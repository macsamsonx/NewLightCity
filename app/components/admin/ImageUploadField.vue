<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    modelValue: string
    label?: string
    placeholder?: string
  }>(),
  {
    label: 'Image',
    placeholder: '/images/example.avif or upload a file',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const uploading = ref(false)
const uploadError = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

function triggerPicker() {
  fileInput.value?.click()
}

async function onFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  uploadError.value = ''
  uploading.value = true

  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await $fetch<{ ok: boolean; url: string }>('/api/admin/upload', {
      method: 'POST',
      body: formData,
    })
    if (res?.url) {
      emit('update:modelValue', res.url)
    }
  } catch (err: unknown) {
    uploadError.value =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
      'Image upload failed. Use JPG, PNG, WebP, or AVIF up to 5 MB.'
  } finally {
    uploading.value = false
    input.value = ''
  }
}
</script>

<template>
  <div class="space-y-2">
    <label v-if="label" class="block text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/60">
      {{ label }}
    </label>

    <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div class="relative h-16 w-24 shrink-0 overflow-hidden rounded-[4px] border border-white/15 bg-black/60">
        <img
          v-if="modelValue"
          :src="modelValue"
          :alt="label"
          class="h-full w-full object-cover"
        />
        <div v-else class="flex h-full w-full items-center justify-center text-[10px] font-bold uppercase text-white/35">
          No Image
        </div>
      </div>

      <div class="flex-1 space-y-2">
        <div class="flex flex-wrap gap-2">
          <input
            :value="modelValue"
            type="text"
            :placeholder="placeholder"
            class="min-w-0 flex-1 rounded-[4px] border border-white/15 bg-black/50 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-brand focus:outline-none"
            @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
          />
          <button
            type="button"
            :disabled="uploading"
            class="shrink-0 rounded-[4px] border border-brand/60 bg-brand/15 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-brand transition hover:bg-brand hover:text-ink disabled:opacity-50 cursor-pointer"
            @click="triggerPicker"
          >
            {{ uploading ? 'Uploading...' : 'Upload Photo' }}
          </button>
        </div>
        <p class="text-[11px] text-white/45">
          JPG, PNG, WebP, or AVIF · Max 5 MB · Saves to <code class="text-white/65">/uploads/</code>
        </p>
        <p v-if="uploadError" class="text-xs font-semibold text-red-400">
          {{ uploadError }}
        </p>
      </div>

      <input
        ref="fileInput"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        class="hidden"
        @change="onFileSelected"
      />
    </div>
  </div>
</template>
