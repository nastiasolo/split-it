import { describe, expect, it, vi } from 'vitest'
import { fetchTripDetails } from './api'

vi.mock('@/lib/supabase', () => ({
  getSupabase: () => {
    throw new Error('Supabase must not be called for an invalid id')
  },
}))

describe('fetchTripDetails', () => {
  it('treats a malformed id as "not found" without querying the database', async () => {
    await expect(fetchTripDetails('t-secret')).rejects.toMatchObject({
      kind: 'not_found',
      message: "This trip doesn't exist or you don't have access to it.",
    })
  })
})
