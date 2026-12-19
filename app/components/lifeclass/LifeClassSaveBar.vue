<script setup lang="ts">
const props = defineProps<{
  readOnly: boolean
  saving: boolean
  /** True when pressing Save would record something. */
  canSave: boolean
  dirty: boolean
  justSaved: boolean
  hasUnrecorded: boolean
  error: string
  /** Added after "Save" on wider screens, e.g. "attendance". */
  saveNoun: string
  /** Show only the button, which then says Saving and Saved itself. Errors still show. */
  buttonOnly?: boolean
}>()

const emit = defineEmits<{
  save: []
}>()

const state = computed(() => {
  if (props.saving) return { text: 'Saving...', class: 'text-white/65' }
  if (props.error) return { text: props.error, class: 'text-red-300' }
  if (props.dirty) return { text: 'Unsaved changes', class: 'text-amber-300' }
  if (props.hasUnrecorded) return { text: 'Not saved yet', class: 'text-white/65' }
  if (props.justSaved) return { text: 'Saved', class: 'text-emerald-300' }
  return { text: 'Up to date', class: 'text-white/65' }
})

const buttonStatus = computed(() => {
  if (!props.buttonOnly) return ''
  if (props.saving) return 'Saving...'
  if (props.justSaved && !props.canSave) return 'Saved'
  return ''
})
</script>

<template>
  <div
    class="sticky bottom-[var(--lc-nav-h)] z-10 -mx-5 mt-4 flex items-center justify-between gap-3 border-t border-white/15 bg-[#111111] px-5 py-3 sm:mx-0 sm:rounded-t-[6px] sm:border-x"
  >
    <p v-if="buttonOnly" role="status" class="min-w-0 text-xs font-bold text-red-300">
      {{ saving ? '' : error }}
    </p>
    <div v-else class="min-w-0">
      <p class="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-white/65">
        <slot />
      </p>
      <p v-if="!readOnly" role="status" :class="['mt-0.5 text-xs font-bold', state.class]">
        {{ state.text }}
      </p>
    </div>
    <button
      v-if="!readOnly"
      type="button"
      :disabled="saving || !canSave"
      class="h-12 shrink-0 rounded-[4px] bg-brand px-5 text-sm font-extrabold text-ink hover:bg-brand-hover disabled:cursor-default disabled:opacity-50 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      @click="emit('save')"
    >
      <template v-if="buttonStatus">{{ buttonStatus }}</template>
      <template v-else>
        Save<span class="hidden sm:inline">&nbsp;{{ saveNoun }}</span>
      </template>
    </button>
  </div>
</template>
