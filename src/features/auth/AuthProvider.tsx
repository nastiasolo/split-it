import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { getSupabase } from '@/lib/supabase'
import { AuthContext, type AuthState } from './auth-context'

const LOADING: AuthState = { status: 'loading', session: null, user: null }
const SIGNED_OUT: AuthState = { status: 'signed_out', session: null, user: null }

/**
 * Tracks the Supabase session. supabase-js stores the session in localStorage,
 * refreshes the access token automatically, and emits events we mirror here —
 * including sign-outs from other tabs and expired sessions.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>(LOADING)

  useEffect(() => {
    const supabase = getSupabase()

    // Only plain state updates in this callback: calling other Supabase methods inside it
    // can deadlock the auth client.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') queryClient.clear() // never keep another user's data in memory
      setState(session ? { status: 'signed_in', session, user: session.user } : SIGNED_OUT)
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])

  return <AuthContext value={state}>{children}</AuthContext>
}
