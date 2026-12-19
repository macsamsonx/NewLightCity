import type { LifeClassWorkbookPart } from '../../shared/types/admin'

/** The three parts of the book page, in print order. `name` is the spoken form for screen readers. */
export const LIFECLASS_WORKBOOK_PARTS: {
  id: LifeClassWorkbookPart
  label: string
  name: string
}[] = [
  { id: 'devotion', label: 'Devotion', name: 'devotion' },
  { id: 'bible', label: 'Bible', name: 'Bible reading' },
  { id: 'prayer', label: 'Prayer', name: 'prayer' },
]

/** One student's ticks for a week: 7 days for each part. */
export type LifeclassWorkbookChecks = Record<LifeClassWorkbookPart, boolean[]>

/**
 * Parts that were never recorded for an older week stay out of the count and the grade until
 * one of their boxes is ticked.
 */
export function lifeclassPartCounts(
  checks: LifeclassWorkbookChecks,
  uncountedParts: LifeClassWorkbookPart[],
  part: LifeClassWorkbookPart,
): boolean {
  return !uncountedParts.includes(part) || checks[part].some(Boolean)
}

export function lifeclassWorkbookTotals(
  checks: LifeclassWorkbookChecks,
  uncountedParts: LifeClassWorkbookPart[],
): { done: number; total: number } {
  const counted = LIFECLASS_WORKBOOK_PARTS.filter(({ id }) =>
    lifeclassPartCounts(checks, uncountedParts, id),
  ).flatMap(({ id }) => checks[id])
  return { done: counted.filter(Boolean).length, total: counted.length }
}

export function lifeclassAllTicked(checks: LifeclassWorkbookChecks): boolean {
  return LIFECLASS_WORKBOOK_PARTS.every(({ id }) => checks[id].every(Boolean))
}

export function lifeclassBoxClass(checked: boolean, counts: boolean, readOnly: boolean): string[] {
  return [
    'items-center justify-center rounded-[4px] border font-extrabold leading-none tabular-nums',
    readOnly
      ? ''
      : 'cursor-pointer hover:border-white/25 focus-visible:outline-2 focus-visible:outline-brand',
    checked
      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
      : 'border-white/15 bg-black/40 text-white/65',
    counts ? '' : 'border-dashed',
  ]
}
