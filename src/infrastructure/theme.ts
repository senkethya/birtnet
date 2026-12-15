export type Theme = 'system' | 'light' | 'dark'
const key = 'birdnet.theme'

export function isTheme(value: unknown): value is Theme {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function readTheme(): Theme {
  try {
    const value = localStorage.getItem(key)
    return isTheme(value) ? value : 'system'
  } catch {
    return 'system'
  }
}

export function saveTheme(theme: Theme): boolean {
  try {
    localStorage.setItem(key, theme)
    return true
  } catch {
    return false
  }
}
