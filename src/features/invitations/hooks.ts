import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tripKeys } from '@/features/trips/hooks'
import {
  acceptEmailInvitation,
  acceptInvitation,
  createInvitation,
  fetchMyInvitations,
  fetchTripInvitations,
  previewInvitation,
  revokeInvitation,
  type InvitationKind,
} from './api'

export const invitationKeys = {
  trip: (tripId: string) => ['invitations', 'trip', tripId] as const,
  mine: ['invitations', 'mine'] as const,
  preview: (secret: string) => ['invitations', 'preview', secret] as const,
}

/** Open invitations of a trip. Only enabled for the owner (others would get an empty list anyway). */
export function useTripInvitations(tripId: string, enabled: boolean) {
  return useQuery({
    queryKey: invitationKeys.trip(tripId),
    queryFn: () => fetchTripInvitations(tripId),
    enabled,
  })
}

export function useCreateInvitation(tripId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ kind, email }: { kind: InvitationKind; email?: string }) =>
      createInvitation(tripId, kind, email ?? null),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: invitationKeys.trip(tripId) }),
  })
}

export function useRevokeInvitation(tripId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (invitationId: string) => revokeInvitation(invitationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: invitationKeys.trip(tripId) }),
  })
}

/**
 * Looks up an invitation. Every failed lookup counts towards the rate limit,
 * so this never retries or refetches by itself.
 */
export function useInvitationPreview(secret: string) {
  return useQuery({
    queryKey: invitationKeys.preview(secret),
    queryFn: () => previewInvitation(secret),
    enabled: secret.length > 0,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useAcceptInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (secret: string) => acceptInvitation(secret),
    onSuccess: (result) => {
      if (result.status === 'ok') void queryClient.invalidateQueries({ queryKey: tripKeys.all })
    },
  })
}

export function useMyInvitations() {
  return useQuery({ queryKey: invitationKeys.mine, queryFn: fetchMyInvitations })
}

export function useAcceptEmailInvitation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (invitationId: string) => acceptEmailInvitation(invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: invitationKeys.mine })
      void queryClient.invalidateQueries({ queryKey: tripKeys.all })
    },
  })
}
