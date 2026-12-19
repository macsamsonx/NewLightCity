/**
 * After a filter changes, bring the first result back into view if it is hidden under the pinned
 * rows. `pinned` can include rows that are not pinned at the current screen size.
 */
export function showLifeclassListStart(
  list: HTMLElement | null,
  pinned: (HTMLElement | null)[],
) {
  if (!list) return
  const pinnedBottom = Math.max(...pinned.map((el) => el?.getBoundingClientRect().bottom ?? 0))
  const hidden = pinnedBottom - list.getBoundingClientRect().top
  if (hidden > 0) window.scrollBy({ top: -hidden, behavior: 'instant' })
}
