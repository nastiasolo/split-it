/**
 * Build-time safety checks for the browser environment variables (run from vite.config.ts).
 *
 * Everything in a VITE_ variable is published inside the JavaScript bundle, so:
 * - a Supabase *secret* key (service_role / sb_secret_…) must never be used — that would give
 *   every visitor full database access, bypassing Row Level Security;
 * - on Vercel a missing variable would ship an app that can't log anyone in, so fail the deploy.
 */
export type BuildEnv = Record<string, string | undefined>

function jwtRole(key: string): string | undefined {
  const payload = key.split('.')[1]
  if (!payload) return undefined
  try {
    const json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { role?: unknown }
    return typeof json.role === 'string' ? json.role : undefined
  } catch {
    return undefined
  }
}

/** Returns the problems found; an empty list means the build may continue. */
export function checkBuildEnv(env: BuildEnv, { requireSupabase }: { requireSupabase: boolean }): string[] {
  const problems: string[] = []
  const key = env.VITE_SUPABASE_ANON_KEY ?? ''

  if (key.startsWith('sb_secret_') || jwtRole(key) === 'service_role') {
    problems.push(
      'VITE_SUPABASE_ANON_KEY contains a Supabase SECRET key. Use the publishable (anon) key instead, and rotate the secret key if it was ever deployed.',
    )
  }
  for (const [name, value] of Object.entries(env)) {
    if (name.startsWith('VITE_') && name !== 'VITE_SUPABASE_ANON_KEY' && value?.startsWith('sb_secret_')) {
      problems.push(`${name} contains a Supabase secret key. Secret keys must never be in VITE_ variables.`)
    }
  }

  if (requireSupabase) {
    if (!env.VITE_SUPABASE_URL) problems.push('VITE_SUPABASE_URL is not set.')
    if (!key) problems.push('VITE_SUPABASE_ANON_KEY is not set.')
    if (env.VITE_SUPABASE_URL && !env.VITE_SUPABASE_URL.startsWith('https://')) {
      problems.push('VITE_SUPABASE_URL must be an https:// URL in a deployed build.')
    }
  }
  return problems
}

type VercelConfig = { headers: { source: string; headers: { key: string; value: string }[] }[] }

/**
 * The site-wide headers from vercel.json, for `vite preview`, so the production security
 * headers (including the Content-Security-Policy) are exercised locally too. The local
 * Supabase origin is added to connect-src because production only allows *.supabase.co.
 */
export function previewHeaders(vercel: VercelConfig, supabaseUrl: string | undefined): Record<string, string> {
  const site = vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? []
  const headers = Object.fromEntries(site.map((h) => [h.key, h.value]))
  const csp = headers['Content-Security-Policy']
  if (csp && supabaseUrl && !supabaseUrl.startsWith('https://')) {
    const origin = new URL(supabaseUrl).origin
    headers['Content-Security-Policy'] = csp.replace(
      'connect-src',
      `connect-src ${origin} ${origin.replace(/^http/, 'ws')}`,
    )
  }
  return headers
}
