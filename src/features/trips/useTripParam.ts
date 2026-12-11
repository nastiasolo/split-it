import { useParams } from 'react-router'
import { useTripDetails } from './hooks'

/** Trip data for pages nested under /trips/:tripId (TripLayout handles errors). */
export function useTripFromRoute() {
  const { tripId = '' } = useParams()
  return useTripDetails(tripId)
}
