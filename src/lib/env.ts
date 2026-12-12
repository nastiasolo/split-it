import { z } from './zod'

/**
 * Validates environment variables once, at startup.
 * Supabase values are optional until Phase 4, so the UI can run without a backend;
 * code that needs Supabase calls `getSupabase()`, which fails with a clear message.
 */
const schema = z.object({
  VITE_SUPABASE_URL: z.url().optional().or(z.literal('')),
  VITE_SUPABASE_ANON_KEY: z.string().optional(),
  VITE_APP_URL: z.url().optional().or(z.literal('')),
})

const parsed = schema.safeParse(import.meta.env)
if (!parsed.success) {
  // Misconfiguration is a developer error: fail loudly in the console.
  console.error('Invalid environment variables', z.treeifyError(parsed.error))
}
const raw = parsed.success ? parsed.data : {}

export const env = {
  supabaseUrl: raw.VITE_SUPABASE_URL || undefined,
  supabaseAnonKey: raw.VITE_SUPABASE_ANON_KEY || undefined,
  appUrl: raw.VITE_APP_URL || window.location.origin,
} as const

export const isSupabaseConfigured = Boolean(env.supabaseUrl && env.supabaseAnonKey)
