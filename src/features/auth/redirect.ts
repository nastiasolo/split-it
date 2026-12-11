const STORAGE_KEY = 'split-it:after-login'

/**
 * Only allow redirects to paths inside this app. Rejects absolute URLs ("https://evil"),
 * protocol-relative URLs ("//evil") and backslash tricks ("/\evil") — open-redirect protection.
 */
export function safeRedirectPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/'
  if (next.startsWith('/login') || next.startsWith('/auth/')) return '/'
  return next
}

/** Remember where to go after login, for the email-link flow (which can't carry ?next=). */
export function rememberRedirect(next: string | null | undefined) {
  try {
    sessionStorage.setItem(STORAGE_KEY, safeRedirectPath(next))
  } catch {
    // storage unavailable — fall back to the dashboard
  }
}

export function takeRememberedRedirect(): string {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY)
    sessionStorage.removeItem(STORAGE_KEY)
    return safeRedirectPath(value)
  } catch {
    return '/'
  }
}
