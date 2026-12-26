import { useState } from 'react'

export function usePreference<T>(name: string, fallback: T, valid: readonly T[] | ((value: T) => boolean)) {
  const key = 'birdnet.research.settings.v1.' + name
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) {
        const saved = JSON.parse(raw)
        if (typeof valid === 'function' ? valid(saved) : valid.includes(saved)) return saved
      }
    } catch { /* Invalid or unavailable storage. */ }
    return fallback
  })
  function change(next: T) {
    setValue(next)
    try { localStorage.setItem(key, JSON.stringify(next)) }
    catch { /* Retain the in-memory choice. */ }
  }
  return [value, change] as const
}
