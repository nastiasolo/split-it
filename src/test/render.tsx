import type { Session, User } from '@supabase/supabase-js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import { useEffect, useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/app/router'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { AuthContext, type AuthState } from '@/features/auth/auth-context'

/** Same id as the fixtures' current user (Anna), so "you" labels line up with fixture data. */
export const TEST_USER = { id: 'u-anna', email: 'anna@example.com' } as User

export const signedIn: AuthState = {
  status: 'signed_in',
  user: TEST_USER,
  session: { user: TEST_USER } as Session,
}
export const signedOut: AuthState = { status: 'signed_out', session: null, user: null }

let setAuthState: ((state: AuthState) => void) | null = null

/** Stands in for AuthProvider: holds auth state that tests can change, like real auth events. */
function TestAuth({ initial, children }: { initial: AuthState; children: React.ReactNode }) {
  const [state, setState] = useState(initial)
  useEffect(() => {
    setAuthState = setState
  }, [])
  return <AuthContext value={state}>{children}</AuthContext>
}

/** Simulates a Supabase auth event (e.g. SIGNED_OUT). */
export function setTestAuth(state: AuthState) {
  act(() => setAuthState?.(state))
}

/** Renders the real route tree at `path` with a given auth state (no real Supabase). */
export function renderApp(path: string, auth: AuthState = signedIn) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TestAuth initial={auth}>
          <RouterProvider router={router} />
        </TestAuth>
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return { router, queryClient }
}
