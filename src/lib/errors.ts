/**
 * Centralised error handling.
 * Everything that reaches the UI is turned into an AppError with a `kind`,
 * so components can show one consistent, user-friendly English message.
 */
export type AppErrorKind =
  | 'network'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'config'
  | 'unknown'

export class AppError extends Error {
  readonly kind: AppErrorKind

  constructor(kind: AppErrorKind, message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'AppError'
    this.kind = kind
  }
}

const DEFAULT_MESSAGES: Record<AppErrorKind, string> = {
  network: 'You appear to be offline. Check your connection and try again.',
  unauthenticated: 'Your session has expired. Please log in again.',
  forbidden: "You don't have permission to do that.",
  not_found: "We couldn't find what you were looking for.",
  validation: 'Some of the information entered is invalid.',
  conflict: 'This was changed by someone else. Reload and try again.',
  config: 'The app is not configured correctly.',
  unknown: 'Something went wrong. Please try again.',
}

/** Postgres / PostgREST error codes we map to friendly kinds. Extended in Phase 4+. */
const PG_CODE_KINDS: Record<string, AppErrorKind> = {
  '42501': 'forbidden', // insufficient_privilege (incl. RLS violations)
  PGRST301: 'unauthenticated', // JWT expired/invalid
  PGRST116: 'not_found', // .single() returned no rows
  '23505': 'conflict', // unique_violation
  '23514': 'validation', // check_violation
  '22023': 'validation', // invalid_parameter_value (raised by our RPCs)
  P0001: 'validation', // raise_exception: our RPCs' user-facing errors (message shown as-is)
}

/** Codes whose server message is written for users (English, no internals) and shown verbatim. */
const SHOW_SERVER_MESSAGE = new Set(['P0001'])

function hasCode(e: unknown): e is { code: string; message?: string } {
  return typeof e === 'object' && e !== null && typeof (e as { code?: unknown }).code === 'string'
}

/** Normalises any thrown value into an AppError. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) {
    return new AppError('network', DEFAULT_MESSAGES.network, { cause: error })
  }
  // supabase-js doesn't throw on a failed request: it resolves with code '' and a message
  // like "TypeError: Failed to fetch" (Chrome), "...NetworkError..." (Firefox) or "...Load failed" (Safari).
  if (hasCode(error) && error.code === '' && /fetch|network|load failed/i.test(error.message ?? '')) {
    return new AppError('network', DEFAULT_MESSAGES.network, { cause: error })
  }
  if (hasCode(error)) {
    const kind = PG_CODE_KINDS[error.code] ?? 'unknown'
    const message =
      SHOW_SERVER_MESSAGE.has(error.code) && error.message ? error.message : DEFAULT_MESSAGES[kind]
    return new AppError(kind, message, { cause: error })
  }
  return new AppError('unknown', DEFAULT_MESSAGES.unknown, { cause: error })
}

/** The message to show the user for any error. */
export function getErrorMessage(error: unknown): string {
  return toAppError(error).message
}

/**
 * Whether a screen should replace its content with an error. A failed background refresh
 * while offline keeps showing what's already loaded (the offline banner explains it); any
 * other error — e.g. you were removed from the trip — replaces the stale content.
 */
export function shouldShowError(error: unknown, hasData: boolean): boolean {
  if (!error) return false
  return !hasData || toAppError(error).kind !== 'network'
}
