import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { env } from './env'
import { AppError } from './errors'

export type TypedSupabaseClient = SupabaseClient<Database>

let client: TypedSupabaseClient | null = null

/**
 * Returns the single shared Supabase client, created lazily.
 * Uses the public anon/publishable key only: all data protection comes from RLS in the database.
 * Types come from `npm run db:types`, so queries are checked against the real schema.
 */
export function getSupabase(): TypedSupabaseClient {
  if (client) return client
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new AppError(
      'config',
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.',
    )
  }
  client = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // We handle email links ourselves on /auth/confirm (token_hash flow).
      detectSessionInUrl: false,
    },
    // TanStack Query is the single retry layer (see queryClient.ts); stacking supabase-js's own
    // retries on top would multiply attempts and delay the "you're offline" message.
    db: { retry: false },
  })
  return client
}
