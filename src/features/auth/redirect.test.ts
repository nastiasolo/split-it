import { describe, expect, it } from 'vitest'
import { rememberRedirect, safeRedirectPath, takeRememberedRedirect } from './redirect'

describe('safeRedirectPath (open-redirect protection)', () => {
  it.each([
    ['/trips/abc', '/trips/abc'],
    ['/join/token?x=1', '/join/token?x=1'],
    [null, '/'],
    ['', '/'],
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['/login', '/'],
    ['/auth/confirm', '/'],
  ])('%j → %j', (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected)
  })

  it('remembers a redirect once', () => {
    rememberRedirect('/trips/abc')
    expect(takeRememberedRedirect()).toBe('/trips/abc')
    expect(takeRememberedRedirect()).toBe('/')
  })

  it('never remembers an unsafe redirect', () => {
    rememberRedirect('https://evil.example')
    expect(takeRememberedRedirect()).toBe('/')
  })
})
