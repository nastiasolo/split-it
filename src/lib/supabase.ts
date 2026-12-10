import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from './env'
import { AppError } from './errors'

// TODO(Phase 4): pass the generated `Database` type as the generic
// (`supabase gen types typescript`) so every query is fully typed.
let client: SupabaseClient | null = null

/**
 * Returns the single shared Supabase client, created lazily.
 * Uses the public anon key only: all data protection comes from RLS in the database.
 */
export function getSupabase(): SupabaseClient {
  if (client) return client
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new AppError(
      'config',
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.',
    )
  }
  client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  })
  return client
}
