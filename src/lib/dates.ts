/** Calendar-date helpers. ISO date strings ("YYYY-MM-DD") compare correctly as strings. */

/** Today's date in the user's local time zone, as "YYYY-MM-DD". */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export type TripTiming = 'upcoming' | 'ongoing' | 'past'

export function getTripTiming(startDate: string, endDate: string, today: string): TripTiming {
  if (today < startDate) return 'upcoming'
  if (today > endDate) return 'past'
  return 'ongoing'
}

export const TRIP_TIMING_LABEL: Record<TripTiming, string> = {
  upcoming: 'Upcoming',
  ongoing: 'On the road',
  past: 'Finished',
}
