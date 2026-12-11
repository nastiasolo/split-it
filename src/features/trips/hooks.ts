import { useQuery } from '@tanstack/react-query'
import { fetchTripDetails, fetchTrips } from './api'

/** Query keys in one place, so realtime updates (Phase 8) can invalidate them precisely. */
export const tripKeys = {
  all: ['trips'] as const,
  detail: (tripId: string) => ['trips', tripId] as const,
}

export function useTrips() {
  return useQuery({ queryKey: tripKeys.all, queryFn: fetchTrips })
}

/** All data for one trip. Shared by every trip tab (cached, fetched once). */
export function useTripDetails(tripId: string) {
  return useQuery({ queryKey: tripKeys.detail(tripId), queryFn: () => fetchTripDetails(tripId) })
}
