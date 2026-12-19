<script setup lang="ts">
import type { LifeClassBatchSession } from '../../../shared/types/admin'

const props = defineProps<{
  /** The class's sessions as saved, in order. */
  sessions: LifeClassBatchSession[]
}>()

/** Edited date per session id. Nothing is saved until the form is. */
const dates = defineModel<Record<number, string>>({ required: true })

/** Date each session had before its latest edit, so a typed date counts as one move. */
const movedFrom = ref<Record<number, string>>({ ...dates.value })
const lastEditedId = ref<number | null>(null)
const status = ref('')

function sessionLabel(s: LifeClassBatchSession): string {
  if (s.sessionType === 'encounter') return 'Encounter'
  if (s.sessionType === 'graduation') return 'Graduation'
  return `Week ${s.weekNumber}`
}

function daysLabel(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`
}

const rows = computed(() =>
  props.sessions.map((session, index) => {
    const date = dates.value[session.id] || ''
    const earlier = props.sessions.slice(0, index).reverse()
    const after = earlier.find((s) => date && (dates.value[s.id] || '') > date)
    const sameDay = earlier.find((s) => date && dates.value[s.id] === date)
    return {
      session,
      date,
      label: sessionLabel(session),
      isStart: session.weekNumber === 1,
      was: session.sessionDate && session.sessionDate !== date ? session.sessionDate : null,
      note: after
        ? `Before ${sessionLabel(after)}`
        : sameDay
          ? `Same day as ${sessionLabel(sameDay)}`
          : '',
    }
  }),
)

// Desktop shows two columns: up to the Encounter, then everything after it.
const columns = computed(() => {
  const encounter = rows.value.findIndex((r) => r.session.sessionType === 'encounter')
  const split = encounter >= 0 ? encounter + 1 : Math.ceil(rows.value.length / 2)
  return [rows.value.slice(0, split), rows.value.slice(split)].filter((c) => c.length > 0)
})

/** After one session moves, offer to move the later ones by the same number of days. */
const offer = computed(() => {
  const session = props.sessions.find((s) => s.id === lastEditedId.value)
  if (!session) return null
  const days = lifeclassDaysBetween(movedFrom.value[session.id], dates.value[session.id])
  if (!days) return null
  const later = props.sessions.filter((s) => s.sessionNumber > session.sessionNumber)
  const movable = later.filter((s) => !s.hasAttendance && dates.value[s.id])
  if (movable.length === 0) return null
  return {
    sessionId: session.id,
    days,
    movable,
    someStay: movable.length < later.length,
    label: `Move the ${movable.length === 1 ? 'later session' : `${movable.length} later sessions`} ${daysLabel(Math.abs(days))} ${days > 0 ? 'later' : 'earlier'} too`,
  }
})

function setDate(id: number, value: string) {
  dates.value = { ...dates.value, [id]: value }
  lastEditedId.value = id
  status.value = ''
}

function moveLaterSessions() {
  const current = offer.value
  if (!current) return
  const next = { ...dates.value }
  for (const s of current.movable) {
    next[s.id] = lifeclassAddDays(next[s.id]!, current.days)
  }
  dates.value = next
  movedFrom.value = { ...next }
  lastEditedId.value = null
  status.value = `${current.movable.length} later ${current.movable.length === 1 ? 'session' : 'sessions'} moved ${daysLabel(Math.abs(current.days))} ${current.days > 0 ? 'later' : 'earlier'}. Save Changes to keep it.`
}
</script>

<template>
  <fieldset>
    <legend class="text-sm font-extrabold text-white">Class dates</legend>
    <p class="mt-1 text-xs text-white/60">
      The class starts on its Week 1 date. Change any date to move that session.
    </p>

    <div class="mt-3 grid items-start gap-x-8 sm:grid-cols-2">
      <ul
        v-for="(column, columnIndex) in columns"
        :key="columnIndex"
        :class="['divide-y divide-white/8 border-white/8', columnIndex > 0 ? 'max-sm:border-t' : '']"
      >
        <li v-for="row in column" :key="row.session.id" class="py-2">
          <div class="flex items-center gap-2">
            <label :for="`session-date-${row.session.id}`" class="min-w-0 flex-1">
              <span class="block text-sm font-extrabold text-white">{{ row.label }}</span>
              <span v-if="row.isStart" class="block text-[11px] text-white/60">Class starts</span>
              <span
                v-if="row.session.hasAttendance"
                class="block text-[11px] font-semibold text-emerald-300"
              >
                Attendance saved
              </span>
              <span v-if="row.was" class="block text-[11px] font-semibold text-brand">
                Was {{ formatLifeclassDate(row.was, 'short') }}
              </span>
              <span v-if="row.note" class="block text-[11px] font-semibold text-amber-300">
                {{ row.note }}
              </span>
            </label>
            <span class="w-8 shrink-0 text-right text-xs font-bold text-white/65">
              {{ lifeclassWeekday(row.date) }}
            </span>
            <input
              :id="`session-date-${row.session.id}`"
              :value="row.date"
              type="date"
              required
              min="2000-01-01"
              max="2099-12-31"
              :class="[lifeclassFieldClass, 'max-w-[10.25rem] shrink-0']"
              @input="setDate(row.session.id, ($event.target as HTMLInputElement).value)"
            />
          </div>

          <div v-if="offer && offer.sessionId === row.session.id" class="mt-2">
            <button
              type="button"
              class="min-h-11 w-full rounded-[4px] border border-brand/50 bg-brand/15 px-3 py-2 text-xs font-extrabold text-brand hover:bg-brand hover:text-ink cursor-pointer"
              @click="moveLaterSessions"
            >
              {{ offer.label }}
            </button>
            <p v-if="offer.someStay" class="mt-1 text-[11px] text-white/60">
              Sessions with saved attendance keep their dates.
            </p>
          </div>
        </li>
      </ul>
    </div>

    <p role="status" :class="['text-xs font-semibold text-emerald-300', status ? 'mt-2' : '']">
      {{ status }}
    </p>
  </fieldset>
</template>
