import { describe, expect, it } from 'vitest'
import { applyTheme, readThemePreference, resolveTheme, THEME_STORAGE_KEY } from './theme'

const storageWith = (value: string | null) => ({ getItem: () => value })

describe('readThemePreference', () => {
  it('returns a stored valid preference', () => {
    expect(readThemePreference(storageWith('dark'))).toBe('dark')
  })
  it('defaults to system when nothing or garbage is stored', () => {
    expect(readThemePreference(storageWith(null))).toBe('system')
    expect(readThemePreference(storageWith('purple'))).toBe('system')
  })
  it('defaults to system when storage throws', () => {
    expect(
      readThemePreference({
        getItem: () => {
          throw new Error('denied')
        },
      }),
    ).toBe('system')
  })
  it('uses the key shared with index.html', () => {
    expect(THEME_STORAGE_KEY).toBe('split-it:theme')
  })
})

describe('resolveTheme', () => {
  it('follows the OS only for "system"', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('applyTheme', () => {
  it('toggles the dark class', () => {
    const el = document.createElement('html')
    applyTheme('dark', el)
    expect(el.classList.contains('dark')).toBe(true)
    applyTheme('light', el)
    expect(el.classList.contains('dark')).toBe(false)
  })
})
