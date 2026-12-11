import { MOCK_CURRENT_USER } from '@/mocks/data'
import type { CurrentUser } from '@/types/domain'

/** TODO(Phase 4): read the signed-in user from Supabase Auth + profiles. */
export function useCurrentUser(): CurrentUser {
  return MOCK_CURRENT_USER
}
