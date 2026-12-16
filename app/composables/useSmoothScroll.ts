export function useSmoothScroll() {
  let rafId: number | null = null
  let lenisInstance: {
    raf: (time: number) => void
    scrollTo: (target: string | number | HTMLElement, opts?: { offset?: number; duration?: number }) => void
    stop: () => void
    start: () => void
    destroy: () => void
  } | null = null
  let mutationObserver: MutationObserver | null = null

  function handleAnchorClick(e: MouseEvent) {
    const anchor = (e.target as HTMLElement | null)?.closest('a[href^="#"]') as HTMLAnchorElement | null
    if (!anchor || !lenisInstance) return
    const hash = anchor.getAttribute('href')
    if (!hash || hash === '#') return
    const target = document.querySelector<HTMLElement>(hash)
    if (!target) return
    e.preventDefault()
    lenisInstance.scrollTo(target, { offset: -20, duration: 1.15 })
  }

  onMounted(async () => {
    if (!import.meta.client) return
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReduced) return

    try {
      const { default: Lenis } = await import('lenis')
      lenisInstance = new Lenis({
        duration: 1.15,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.5,
      })

      const raf = (time: number) => {
        lenisInstance?.raf(time)
        rafId = requestAnimationFrame(raf)
      }
      rafId = requestAnimationFrame(raf)

      document.addEventListener('click', handleAnchorClick)

      mutationObserver = new MutationObserver(() => {
        if (!lenisInstance) return
        if (document.body.classList.contains('modal-open')) {
          lenisInstance.stop()
        } else {
          lenisInstance.start()
        }
      })
      mutationObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] })
    } catch {
      // Fallback gracefully to native scroll
    }
  })

  onUnmounted(() => {
    if (rafId !== null) cancelAnimationFrame(rafId)
    document.removeEventListener('click', handleAnchorClick)
    mutationObserver?.disconnect()
    lenisInstance?.destroy()
    lenisInstance = null
  })
}
