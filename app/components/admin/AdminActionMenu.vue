<script lang="ts">
import { ref } from 'vue'

export interface AdminActionMenuItem {
  id: string
  label: string
  icon?: 'edit' | 'delete'
  tone?: 'default' | 'danger'
  dividerBefore?: boolean
  disabled?: boolean
}

const activeMenuId = ref<string | null>(null)
let menuIdCounter = 0
</script>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    items: AdminActionMenuItem[]
    label?: string
    size?: 'sm' | 'md'
  }>(),
  {
    label: 'More actions',
    size: 'sm',
  },
)

const emit = defineEmits<{
  select: [id: string]
}>()

const instanceId = `nlc-action-menu-${++menuIdCounter}`
const triggerRef = ref<HTMLButtonElement | null>(null)
const menuRef = ref<HTMLDivElement | null>(null)
const menuPosition = ref<{ top: number; left: number }>({ top: 0, left: 0 })

const isOpen = computed(() => activeMenuId.value === instanceId)
const hasItems = computed(() => props.items.length > 0)

function updatePosition() {
  const trigger = triggerRef.value
  if (!trigger) return

  const rect = trigger.getBoundingClientRect()
  const menuWidth = menuRef.value?.offsetWidth || 176
  const menuHeight = menuRef.value?.offsetHeight || props.items.length * 36 + 16
  const gap = 6
  const margin = 10

  let left = rect.right - menuWidth
  if (left < margin) left = margin
  if (left + menuWidth > window.innerWidth - margin) {
    left = Math.max(margin, window.innerWidth - menuWidth - margin)
  }

  let top = rect.bottom + gap
  const overflowsBottom = top + menuHeight > window.innerHeight - margin
  const fitsAbove = rect.top - gap - menuHeight >= margin
  if (overflowsBottom && fitsAbove) {
    top = rect.top - gap - menuHeight
  }

  menuPosition.value = { top, left }
}

function closeMenu(restoreFocus = false) {
  if (activeMenuId.value === instanceId) {
    activeMenuId.value = null
  }
  if (restoreFocus) {
    nextTick(() => triggerRef.value?.focus())
  }
}

async function toggleMenu() {
  if (!hasItems.value) return
  if (isOpen.value) {
    closeMenu()
    return
  }
  activeMenuId.value = instanceId
  updatePosition()
  await nextTick()
  updatePosition()
}

function selectItem(item: AdminActionMenuItem) {
  if (item.disabled) return
  closeMenu()
  emit('select', item.id)
}

function onDocumentPointerDown(event: PointerEvent) {
  const target = event.target as Node | null
  if (!target) return
  if (triggerRef.value?.contains(target) || menuRef.value?.contains(target)) {
    return
  }
  closeMenu()
}

function onWindowKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeMenu(true)
  }
}

function onViewportChange() {
  closeMenu()
}

function attachListeners() {
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  window.addEventListener('keydown', onWindowKeydown, true)
  window.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
}

function detachListeners() {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  window.removeEventListener('keydown', onWindowKeydown, true)
  window.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
}

watch(isOpen, (open) => {
  if (!import.meta.client) return
  if (open) {
    attachListeners()
  } else {
    detachListeners()
  }
})

onBeforeUnmount(() => {
  if (import.meta.client) {
    detachListeners()
  }
  if (activeMenuId.value === instanceId) {
    activeMenuId.value = null
  }
})
</script>

<template>
  <div v-if="hasItems" class="relative inline-flex">
    <button
      ref="triggerRef"
      type="button"
      :aria-label="label"
      :title="label"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :class="[
        'inline-flex items-center justify-center rounded-[4px] border transition cursor-pointer',
        size === 'md' ? 'h-11 w-11 lg:h-9 lg:w-9' : 'h-11 w-11 lg:h-8 lg:w-8',
        isOpen
          ? 'border-brand bg-brand/15 text-brand'
          : 'border-white/15 bg-white/5 text-white/75 hover:border-brand hover:bg-brand/10 hover:text-brand',
      ]"
      @click.stop="toggleMenu"
    >
      <svg
        class="h-4 w-4"
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
      >
        <circle cx="12" cy="5.5" r="1.75" />
        <circle cx="12" cy="12" r="1.75" />
        <circle cx="12" cy="18.5" r="1.75" />
      </svg>
    </button>

    <div
      v-if="isOpen"
      ref="menuRef"
      role="menu"
      :aria-label="label"
      class="nlc-action-menu-popover fixed z-[70] min-w-[172px] rounded-[6px] border border-white/15 bg-[#111111] p-1 shadow-[0_16px_36px_rgba(0,0,0,0.55)]"
      :style="{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px` }"
      @click.stop
    >
      <template v-for="(item, idx) in items" :key="item.id">
        <div
          v-if="item.dividerBefore && idx > 0"
          class="my-1 border-t border-white/10"
          role="separator"
        />
        <button
          type="button"
          role="menuitem"
          :disabled="item.disabled"
          :class="[
            'flex min-h-11 w-full items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left text-sm font-bold lg:min-h-9 lg:text-xs transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
            item.tone === 'danger'
              ? 'text-red-300 hover:bg-red-500/15'
              : 'text-white/85 hover:bg-white/8 hover:text-white',
          ]"
          @click="selectItem(item)"
        >
          <!-- Edit Pencil Icon -->
          <svg
            v-if="item.icon === 'edit'"
            class="h-3.5 w-3.5 shrink-0 opacity-85"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>

          <!-- Delete Trash Icon -->
          <svg
            v-else-if="item.icon === 'delete'"
            class="h-3.5 w-3.5 shrink-0 opacity-90"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
          </svg>

          <span>{{ item.label }}</span>
        </button>
      </template>
    </div>
  </div>
</template>
