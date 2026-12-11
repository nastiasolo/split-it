/**
 * Trip data access. Phase 3: backed by mock data with a small artificial delay,
 * so loading states are visible. Phase 5 replaces the bodies with Supabase queries;
 * the function signatures (and therefore all pages) stay the same.
 */
import { AppError } from '@/lib/errors'
import { MOCK_CURRENT_USER, MOCK_EXPENSES, MOCK_MEMBERS, MOCK_TRANSFERS, MOCK_TRIPS } from '@/mocks/data'
import type { Expense, MemberBalance, TripDetails, TripMember, TripSummary } from '@/types/domain'

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Plain sums for the mock layer. In Phase 7 balances come from the database
 * (`get_trip_balances`), computed from stored records.
 */
function sumBalances(members: TripMember[], expenses: Expense[]): MemberBalance[] {
  return members.map(({ userId }) => {
    let paidMinor = 0n
    let owedMinor = 0n
    for (const e of expenses) {
      if (e.paidBy === userId) paidMinor += e.baseAmountMinor
      for (const s of e.splits) if (s.userId === userId) owedMinor += s.baseShareMinor
    }
    return { userId, paidMinor, owedMinor, netMinor: paidMinor - owedMinor }
  })
}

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
  return {
    trip,
    members,
    expenses,
    balances: sumBalances(members, expenses),
    transfers: MOCK_TRANSFERS[tripId] ?? [],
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
