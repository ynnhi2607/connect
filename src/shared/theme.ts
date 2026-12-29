import { useEffect, useState } from 'react'

export type ThemePreference = 'system' | 'dark' | 'light'

/** A display preference, not a credential, so localStorage is fine here. */
const STORAGE_KEY = 'connect.theme'
const prefersLight = () =>
  typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: light)') : null

export function storedTheme(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : 'system'
  } catch {
    return 'system'
  }
}

/** Sets <html data-theme> from the preference; "system" follows the operating system. */
export function applyTheme(preference: ThemePreference) {
  const light = preference === 'light' || (preference === 'system' && Boolean(prefersLight()?.matches))
  document.documentElement.dataset.theme = light ? 'light' : 'dark'
}

/** Call once before the first render so the page never flashes the wrong theme. */
export function initTheme() {
  applyTheme(storedTheme())
  prefersLight()?.addEventListener('change', () => {
    if (storedTheme() === 'system') applyTheme('system')
  })
}

export function useThemePreference() {
  const [preference, setPreference] = useState<ThemePreference>(storedTheme)

  useEffect(() => {
    try {
      if (preference === 'system') localStorage.removeItem(STORAGE_KEY)
      else localStorage.setItem(STORAGE_KEY, preference)
    } catch {
      // Private mode or storage disabled: the choice still applies for this visit.
    }
    applyTheme(preference)
  }, [preference])

  return [preference, setPreference] as const
}
