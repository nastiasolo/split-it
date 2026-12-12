// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { checkBuildEnv } from './build-env.ts'

const jwt = (role: string) =>
  ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'sig'].join('.')

const ok = { VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_abc' }

describe('checkBuildEnv', () => {
  it('accepts a publishable key and an https URL', () => {
    expect(checkBuildEnv(ok, { requireSupabase: true })).toEqual([])
    expect(checkBuildEnv({ ...ok, VITE_SUPABASE_ANON_KEY: jwt('anon') }, { requireSupabase: true })).toEqual([])
  })

  it('refuses secret keys everywhere, even for local builds', () => {
    expect(checkBuildEnv({ ...ok, VITE_SUPABASE_ANON_KEY: 'sb_secret_xyz' }, { requireSupabase: false })).toHaveLength(1)
    expect(checkBuildEnv({ ...ok, VITE_SUPABASE_ANON_KEY: jwt('service_role') }, { requireSupabase: false })).toHaveLength(1)
    expect(checkBuildEnv({ ...ok, VITE_OTHER: 'sb_secret_xyz' }, { requireSupabase: false })).toHaveLength(1)
  })

  it('requires the Supabase variables only for deployed builds', () => {
    expect(checkBuildEnv({}, { requireSupabase: false })).toEqual([])
    expect(checkBuildEnv({}, { requireSupabase: true })).toHaveLength(2)
    expect(checkBuildEnv({ ...ok, VITE_SUPABASE_URL: 'http://abc' }, { requireSupabase: true })).toHaveLength(1)
  })

  it('ignores malformed keys instead of crashing', () => {
    expect(checkBuildEnv({ ...ok, VITE_SUPABASE_ANON_KEY: 'a.%%%.b' }, { requireSupabase: true })).toEqual([])
  })
})
