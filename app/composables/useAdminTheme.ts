export type AdminTheme = 'light' | 'dark'

export function useAdminTheme() {
  const theme = useCookie<AdminTheme>('nlc_admin_theme', {
    default: () => 'light',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    path: '/',
  })

  const isLight = computed(() => theme.value === 'light')
  const isDark = computed(() => theme.value === 'dark')

  function setTheme(next: AdminTheme) {
    theme.value = next
  }

  function toggleTheme() {
    theme.value = theme.value === 'light' ? 'dark' : 'light'
  }

  return {
    theme,
    isLight,
    isDark,
    setTheme,
    toggleTheme,
  }
}
