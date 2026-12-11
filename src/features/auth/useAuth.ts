import type { User } from '@supabase/supabase-js'
import { use } from 'react'
import { AuthContext, type AuthState } from './auth-context'

export function useAuth(): AuthState {
  const context = use(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}

/** The signed-in user. Only use below <RequireAuth>, where a session is guaranteed. */
export function useSignedInUser(): User {
  const auth = useAuth()
  if (auth.status !== 'signed_in') throw new Error('useSignedInUser used without a session')
  return auth.user
}
