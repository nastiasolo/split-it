import { MOCK_CURRENT_USER } from '@/mocks/data'
import type { CurrentUser } from '@/types/domain'

/**
 * TEMPORARY (Phase 4 only): trip screens still show mock data owned by the mock user
 * "Anna", so "you" labels on those screens are computed for her.
 * TODO(Phase 5): delete this file and use useCurrentUser() once trips come from Supabase.
 */
export function useMockViewer(): CurrentUser {
  return MOCK_CURRENT_USER
}
