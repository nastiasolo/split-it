import { describe, expect, it } from 'vitest'
import { AppError, shouldShowError, toAppError } from './errors'

describe('shouldShowError', () => {
  it('shows nothing without an error', () => {
    expect(shouldShowError(null, false)).toBe(false)
  })
  it('shows any error when nothing is loaded yet', () => {
    expect(shouldShowError(new AppError('network', 'offline'), false)).toBe(true)
  })
  it('keeps loaded content on screen when a refresh fails offline', () => {
    expect(shouldShowError(new AppError('network', 'offline'), true)).toBe(false)
  })
  it('replaces loaded content for non-network errors (e.g. removed from the trip)', () => {
    expect(shouldShowError(new AppError('not_found', 'gone'), true)).toBe(true)
  })
})

describe('toAppError for failed requests', () => {
  it.each(['TypeError: Failed to fetch', 'TypeError: NetworkError when attempting to fetch resource.', 'TypeError: Load failed'])(
    'treats a supabase-js connection failure (%s) as a network error',
    (message) => {
      const error = { message, details: '', hint: '', code: '' }
      expect(toAppError(error).kind).toBe('network')
      expect(toAppError(error).message).toMatch(/offline/)
    },
  )
  it('does not treat a server error with a code as a network error', () => {
    expect(toAppError({ message: 'fetch denied', code: '42501' }).kind).toBe('forbidden')
  })
})
