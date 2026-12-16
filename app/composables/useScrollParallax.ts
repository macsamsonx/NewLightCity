export function useScrollParallax(speed = 0.14) {
  const offsetY = ref(0)
  let rafPending = false

  function update() {
    rafPending = false
    if (window.innerWidth < 768) {
      offsetY.value = 0
      return
    }
    const y = Math.min(window.scrollY, 960)
    offsetY.value = Math.round(y * speed * 10) / 10
  }

  function onScroll() {
    if (!rafPending) {
      rafPending = true
      requestAnimationFrame(update)
    }
  }

  onMounted(() => {
    if (!import.meta.client) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
  })

  onUnmounted(() => {
    if (import.meta.client) {
      window.removeEventListener('scroll', onScroll)
    }
  })

  return { offsetY }
}
