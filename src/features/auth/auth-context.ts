import type { Session, User } from '@supabase/supabase-js'
import { createContext } from 'react'

export type AuthState =
  | { status: 'loading'; session: null; user: null }
  | { status: 'signed_out'; session: null; user: null }
  | { status: 'signed_in'; session: Session; user: User }

export const AuthContext = createContext<AuthState | null>(null)
