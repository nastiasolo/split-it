import { QueryClient } from '@tanstack/react-query'
import { toAppError } from '@/lib/errors'

/** Errors that retrying cannot fix. */
const NO_RETRY = new Set(['unauthenticated', 'forbidden', 'not_found', 'validation', 'config'])

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Always try the request: offline it fails fast with "You appear to be offline" instead
      // of waiting silently. Data refreshes automatically when the connection returns.
      networkMode: 'always',
      // 'always' switches this default off, so turn it back on explicitly.
      refetchOnReconnect: true,
      // Retrying while the browser knows it's offline would only delay the error message.
      retry: (failureCount, error) =>
        navigator.onLine && !NO_RETRY.has(toAppError(error).kind) && failureCount < 2,
    },
    // No offline queue: a change made offline fails immediately with a clear message, rather
    // than being replayed later against data that may have changed meanwhile.
    mutations: { retry: false, networkMode: 'always' },
  },
})
