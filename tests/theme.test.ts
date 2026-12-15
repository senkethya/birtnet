import { afterEach, expect, test, vi } from 'vitest'
import { readTheme, saveTheme } from '../src/infrastructure/theme'

afterEach(() => vi.unstubAllGlobals())

test('unknown or missing preferences follow the system', () => {
  const getItem = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce('invalid')
  vi.stubGlobal('localStorage', { getItem })
  expect(readTheme()).toBe('system')
  expect(readTheme()).toBe('system')
})

test.each(['light', 'dark', 'system'] as const)('stores and restores %s', theme => {
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: values.get.bind(values), setItem: values.set.bind(values) })
  expect(saveTheme(theme)).toBe(true)
  expect(values.get('birdnet.theme')).toBe(theme)
  expect(readTheme()).toBe(theme)
})

test('blocked storage leaves the app usable', () => {
  function blocked() { throw new Error('Storage denied') }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  expect(readTheme()).toBe('system')
  expect(saveTheme('dark')).toBe(false)
})
