import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { authErrorMessage } from './errors'

describe('authErrorMessage', () => {
  it('says offline only when there was no response at all', () => {
    expect(authErrorMessage(new AuthRetryableFetchError('Failed to fetch', 0))).toMatch(/offline/)
  })
  it('reports a server-side failure (e.g. email provider rejected the email) honestly', () => {
    const message = authErrorMessage(new AuthRetryableFetchError('Error sending magic link email', 500))
    expect(message).not.toMatch(/offline/)
    expect(message).toMatch(/couldn't send the email/)
  })
  it('maps known API errors and never shows raw server text', () => {
    expect(authErrorMessage(new AuthApiError('Token has expired', 403, 'otp_expired'))).toMatch(/wrong or has expired/)
    expect(authErrorMessage(new AuthApiError('secret internal detail', 400, 'something_new'))).toBe('Something went wrong. Please try again.')
  })
})
