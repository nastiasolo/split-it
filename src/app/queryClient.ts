import { QueryClient } from '@tanstack/react-query'
import { toAppError } from '@/lib/errors'

/** Errors that retrying cannot fix. */
const NO_RETRY = new Set(['unauthenticated', 'forbidden', 'not_found', 'validation', 'config'])

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => !NO_RETRY.has(toAppError(error).kind) && failureCount < 2,
    },
    mutations: { retry: false },
  },
})
