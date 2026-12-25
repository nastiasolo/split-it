import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ideaKeys } from '@/features/wishlist/hooks'
import type { TripStatus } from '@/types/domain'
import {
  createTrip,
  fetchTripDetails,
  fetchTrips,
  leaveTrip,
  removeMember,
  setTripStatus,
  updateTrip,
  type TripInput,
} from './api'

/**
 * Query keys in one place, so mutations and realtime updates (Phase 8) can invalidate them precisely.
 * `all` is a prefix of every key, so invalidating it refreshes the list and every open trip.
 */
export const tripKeys = {
  all: ['trips'] as const,
  list: ['trips', 'list'] as const,
  detail: (tripId: string) => ['trips', 'detail', tripId] as const,
}

export function useTrips() {
  return useQuery({ queryKey: tripKeys.list, queryFn: () => fetchTrips() })
}

/** All data for one trip. Shared by every trip tab (cached, fetched once). */
export function useTripDetails(tripId: string) {
  return useQuery({ queryKey: tripKeys.detail(tripId), queryFn: () => fetchTripDetails(tripId) })
}

export function useCreateTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TripInput) => createTrip(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tripKeys.all }),
  })
}

/** Trip-scoped mutations. Each one refreshes the trip list and this trip on success. */
export function useTripMutations(tripId: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: tripKeys.all })
  return {
    update: useMutation({ mutationFn: (input: TripInput) => updateTrip(tripId, input), onSuccess: refresh }),
    setStatus: useMutation({ mutationFn: (status: TripStatus) => setTripStatus(tripId, status), onSuccess: refresh }),
    removeMember: useMutation({ mutationFn: (userId: string) => removeMember(tripId, userId), onSuccess: refresh }),
    // After leaving, the trip is no longer readable: drop it from the cache instead of refetching it.
    leave: useMutation({
      mutationFn: () => leaveTrip(tripId),
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: tripKeys.detail(tripId) })
        queryClient.removeQueries({ queryKey: ideaKeys.list(tripId) })
        return queryClient.invalidateQueries({ queryKey: tripKeys.list })
      },
    }),
  }
}
