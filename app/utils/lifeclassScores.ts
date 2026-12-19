import type { LifeClassStudentStanding } from '../../shared/types/admin'

export function lifeclassAttendanceTextClass(percent: number | null): string {
  if (percent === null) return 'text-white/55'
  if (percent >= 80) return 'text-emerald-300'
  if (percent >= 60) return 'text-amber-300'
  return 'text-red-300'
}

export function lifeclassGradeTextClass(standing: LifeClassStudentStanding): string {
  if (standing === 'excellent') return 'text-emerald-300'
  if (standing === 'passing') return 'text-brand'
  if (standing === 'at_risk') return 'text-red-300'
  return 'text-white/55'
}
