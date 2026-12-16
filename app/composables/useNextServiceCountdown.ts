import type { Ref } from 'vue'
import type { ServiceScheduleItem } from '../../shared/types/site'

const PH_OFFSET_MS = 8 * 60 * 60 * 1000 // Asia/Manila (UTC+8)

function format24hTo12h(time24: string): string {
  const [hRaw, mRaw] = time24.trim().split(':')
  const h = Number(hRaw)
  const m = Number(mRaw || 0)
  if (!Number.isFinite(h)) return time24
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0')
}

export function useNextServiceCountdown(schedules: Ref<ServiceScheduleItem[]>) {
  const statusLabel = ref('Next gathering')
  const serviceName = ref('Sunday Worship · 8:00 AM')
  const countLabel = ref('Next: Sunday Worship · 8:00 AM')
  const days = ref('00')
  const hours = ref('00')
  const minutes = ref('00')
  const seconds = ref('00')

  function computeNext() {
    const nowUtcMs = Date.now()
    const manilaNow = new Date(nowUtcMs + PH_OFFSET_MS)

    const currentDay = manilaNow.getUTCDay()
    const currentHour = manilaNow.getUTCHours()
    const currentMin = manilaNow.getUTCMinutes()
    const currentSec = manilaNow.getUTCSeconds()
    const currentSecOfDay = currentHour * 3600 + currentMin * 60 + currentSec

    const list = schedules.value || []
    const targets = list.filter((s) => s.isCountdownTarget)
    const pool = targets.length > 0 ? targets : list

    if (pool.length === 0) return

    let bestDiffSec = Number.POSITIVE_INFINITY
    let bestTitle = 'Sunday Worship'
    let bestTimeLabel = '8:00 AM'

    for (const item of pool) {
      const times = item.startTimes24h
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)

      for (const timeStr of times) {
        const [hRaw, mRaw] = timeStr.split(':')
        const h = Number(hRaw)
        const m = Number(mRaw || 0)
        if (!Number.isFinite(h) || !Number.isFinite(m)) continue

        const targetSecOfDay = h * 3600 + m * 60
        let dayDiff = (item.dayOfWeek - currentDay + 7) % 7
        if (dayDiff === 0 && targetSecOfDay <= currentSecOfDay) {
          dayDiff = 7
        }

        const totalDiffSec = dayDiff * 86400 + (targetSecOfDay - currentSecOfDay)
        if (totalDiffSec > 0 && totalDiffSec < bestDiffSec) {
          bestDiffSec = totalDiffSec
          bestTitle = item.title
          bestTimeLabel = format24hTo12h(timeStr)
        }
      }
    }

    if (!Number.isFinite(bestDiffSec)) return

    const d = Math.floor(bestDiffSec / 86400)
    const h = Math.floor((bestDiffSec % 86400) / 3600)
    const m = Math.floor((bestDiffSec % 3600) / 60)
    const s = bestDiffSec % 60

    statusLabel.value = 'Next gathering'
    serviceName.value = `${bestTitle} · ${bestTimeLabel}`
    countLabel.value = `Next: ${bestTitle} · ${bestTimeLabel}`
    days.value = pad2(d)
    hours.value = pad2(h)
    minutes.value = pad2(m)
    seconds.value = pad2(s)
  }

  let timer: ReturnType<typeof setInterval> | null = null

  onMounted(() => {
    computeNext()
    timer = setInterval(computeNext, 1000)
  })

  watch(schedules, () => {
    if (import.meta.client) {
      computeNext()
    }
  })

  onUnmounted(() => {
    if (timer) clearInterval(timer)
  })

  return {
    statusLabel,
    serviceName,
    countLabel,
    days,
    hours,
    minutes,
    seconds,
  }
}
