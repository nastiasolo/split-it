import { useProfile } from '@/features/profile/hooks'
import type { CurrentUser } from '@/types/domain'
import { useSignedInUser } from './useAuth'

/** The signed-in user with their display name. Falls back to the email prefix while loading. */
export function useCurrentUser(): CurrentUser {
  const user = useSignedInUser()
  const { data } = useProfile(user.id)
  const fallback = user.email?.split('@')[0] ?? 'Traveller'
  return { id: user.id, displayName: data?.displayName ?? fallback }
}
