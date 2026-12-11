/**
 * Trip data access. Phase 3: backed by mock data with a small artificial delay,
 * so loading states are visible. Phase 5 replaces the bodies with Supabase queries;
 * the function signatures (and therefore all pages) stay the same.
 */
import { AppError } from '@/lib/errors'
import { computeBalances, simplifyDebts } from '@/lib/money'
import { MOCK_CURRENT_USER, MOCK_EXPENSES, MOCK_MEMBERS, MOCK_TRIPS } from '@/mocks/data'
import type { TripDetails, TripSummary } from '@/types/domain'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function buildDetails(tripId: string): TripDetails {
  const trip = MOCK_TRIPS.find((t) => t.id === tripId)
  const members = MOCK_MEMBERS[tripId]
  // Same message whether the trip doesn't exist or you're not a member (don't leak existence).
  if (!trip || !members?.some((m) => m.userId === MOCK_CURRENT_USER.id)) {
    throw new AppError('not_found', "This trip doesn't exist or you don't have access to it.")
  }
  const expenses = MOCK_EXPENSES.filter((e) => e.tripId === tripId).sort((a, b) =>
    b.expenseDate.localeCompare(a.expenseDate),
  )
  // Phase 7: balances come from the database (`get_trip_balances`) instead.
  const balances = computeBalances(
    members.map((m) => m.userId),
    expenses,
  )
  return {
    trip,
    members,
    expenses,
    balances,
    transfers: simplifyDebts(balances),
    totalMinor: expenses.reduce((sum, e) => sum + e.baseAmountMinor, 0n),
  }
}

export async function fetchTrips(): Promise<TripSummary[]> {
  await delay(150)
  return MOCK_TRIPS.filter((t) => MOCK_MEMBERS[t.id]?.some((m) => m.userId === MOCK_CURRENT_USER.id)).map(
    (trip) => {
      const d = buildDetails(trip.id)
      return {
        trip,
        members: d.members,
        totalMinor: d.totalMinor,
        expenseCount: d.expenses.length,
        myNetMinor: d.balances.find((b) => b.userId === MOCK_CURRENT_USER.id)?.netMinor ?? 0n,
      }
    },
  )
}

export async function fetchTripDetails(tripId: string): Promise<TripDetails> {
  await delay(150)
  return buildDetails(tripId)
}
