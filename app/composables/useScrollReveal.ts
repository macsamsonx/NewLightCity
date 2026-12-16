export function useScrollReveal() {
  let observer: IntersectionObserver | null = null

  onMounted(() => {
    const els = Array.from(
      document.querySelectorAll<HTMLElement>('.nlc-reveal, .nlc-line-x, .nlc-line-y, .nlc-img-reveal'),
    )
    if (els.length === 0) return

    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      els.forEach((el) => el.classList.add('is-visible'))
      return
    }

    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer?.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' },
    )

    for (const el of els) {
      observer.observe(el)
    }
  })

  onUnmounted(() => {
    observer?.disconnect()
    observer = null
  })
}
