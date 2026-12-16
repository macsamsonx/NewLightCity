const SECTION_IDS = ['home', 'about', 'ministries', 'messages', 'events', 'pastors', 'visit', 'connect'] as const

export function useActiveSection() {
  const activeSection = ref<string>('home')
  let observer: IntersectionObserver | null = null

  onMounted(() => {
    if (!import.meta.client || typeof IntersectionObserver === 'undefined') return

    observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]?.target.id) {
          activeSection.value = visible[0].target.id
        }
      },
      {
        rootMargin: '-35% 0px -45% 0px',
        threshold: [0, 0.25, 0.5],
      },
    )

    for (const id of SECTION_IDS) {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    }
  })

  onUnmounted(() => {
    observer?.disconnect()
    observer = null
  })

  return { activeSection }
}
