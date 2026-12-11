import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js'

/** Maps Supabase Auth errors to clear English messages. Raw server messages are never shown. */
export function authErrorMessage(error: unknown): string {
  if (isAuthRetryableFetchError(error)) return 'You appear to be offline. Check your connection and try again.'
  if (isAuthApiError(error)) {
    switch (error.code) {
      case 'otp_expired':
        return 'That code is wrong or has expired. Check the latest email or request a new code.'
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit':
        return 'Too many attempts. Please wait a minute and try again.'
      case 'email_address_invalid':
      case 'validation_failed':
        return 'Please enter a valid email address.'
      case 'signup_disabled':
        return 'New sign-ups are currently closed.'
      default:
        if (error.status === 429) return 'Too many attempts. Please wait a minute and try again.'
    }
  }
  return 'Something went wrong. Please try again.'
}
