/**
 * TEST FIXTURES — used only by tests (the app reads real data from Supabase).
 * Screen tests mock `@/features/trips/api` with `fixtureTrips()` / `fixtureTripDetails()`.
 *
 * Every figure is consistent: splits sum to the expense, base shares sum to the
 * converted amount, and balances in each trip sum to exactly zero
 * (verified in data.test.ts).
 */
import { AppError } from '@/lib/errors'
import { computeBalances, simplifyDebts } from '@/lib/money'
import type { CurrentUser, Expense, ExpenseCategory, Trip, TripDetails, TripMember, TripSummary } from '@/types/domain'

const ANNA = 'u-anna'
const JONAS = 'u-jonas'
const MARIA = 'u-maria'
const PETER = 'u-peter'

export const MOCK_CURRENT_USER: CurrentUser = { id: ANNA, displayName: 'Anna' }

const NAMES: Record<string, string> = {
  [ANNA]: 'Anna Larsen',
  [JONAS]: 'Jonas Berg',
  [MARIA]: 'Maria Costa',
  [PETER]: 'Peter Holm',
}

function member(userId: string, role: TripMember['role'], joinedAt: string): TripMember {
  return { userId, displayName: NAMES[userId] ?? 'Unknown', role, joinedAt }
}

export const MOCK_TRIPS: Trip[] = [
  {
    id: 't-thailand',
    name: 'Thailand Winter',
    destination: 'Bangkok & Krabi',
    startDate: '2026-11-20',
    endDate: '2026-12-12',
    baseCurrency: 'DKK',
    status: 'active',
    createdBy: ANNA,
    createdAt: '2026-09-02T18:21:00Z',
  },
  {
    id: 't-italy',
    name: 'Italy Summer Trip',
    destination: 'Puglia',
    startDate: '2027-07-03',
    endDate: '2027-07-17',
    baseCurrency: 'EUR',
    status: 'active',
    createdBy: MARIA,
    createdAt: '2026-11-30T09:10:00Z',
  },
  {
    id: 't-prague',
    name: 'Prague Weekend',
    destination: 'Prague',
    startDate: '2026-10-09',
    endDate: '2026-10-11',
    baseCurrency: 'DKK',
    status: 'archived',
    createdBy: PETER,
    createdAt: '2026-08-15T12:00:00Z',
  },
]

export const MOCK_MEMBERS: Record<string, TripMember[]> = {
  't-thailand': [
    member(ANNA, 'owner', '2026-09-02T18:21:00Z'),
    member(PETER, 'member', '2026-09-03T07:45:00Z'),
    member(MARIA, 'member', '2026-09-03T10:02:00Z'),
    member(JONAS, 'member', '2026-09-05T20:13:00Z'),
  ],
  't-italy': [
    member(MARIA, 'owner', '2026-11-30T09:10:00Z'),
    member(ANNA, 'member', '2026-11-30T12:30:00Z'),
    member(JONAS, 'member', '2026-12-01T08:00:00Z'),
  ],
  't-prague': [
    member(PETER, 'owner', '2026-08-15T12:00:00Z'),
    member(ANNA, 'member', '2026-08-15T14:00:00Z'),
  ],
}

type Share = [userId: string, shareMinor: bigint, baseShareMinor: bigint]

function expense(
  id: string,
  tripId: string,
  e: {
    paidBy: string
    amountMinor: bigint
    currency: string
    rate: string
    baseAmountMinor: bigint
    split: Expense['splitMethod']
    category: ExpenseCategory | null
    comment: string | null
    date: string
    shares: Share[]
  },
): Expense {
  return {
    id,
    tripId,
    paidBy: e.paidBy,
    amountMinor: e.amountMinor,
    currency: e.currency,
    exchangeRate: e.rate,
    rateSource: e.currency === 'DKK' ? 'same' : 'auto',
    rateDate: e.currency === 'DKK' ? null : e.date,
    baseCurrency: 'DKK',
    baseAmountMinor: e.baseAmountMinor,
    splitMethod: e.split,
    category: e.category,
    comment: e.comment,
    expenseDate: e.date,
    createdBy: e.paidBy,
    createdAt: `${e.date}T12:00:00Z`,
    version: 1,
    deletedAt: null,
    splits: e.shares.map(([userId, shareMinor, baseShareMinor]) => ({ userId, shareMinor, baseShareMinor })),
  }
}

// Rates: THB→DKK 0.1950, EUR→DKK 7.4600, CZK→DKK 0.2950
export const MOCK_EXPENSES: Expense[] = [
  expense('e-taxi', 't-thailand', {
    paidBy: JONAS, amountMinor: 50000n, currency: 'DKK', rate: '1.0000000000', baseAmountMinor: 50000n,
    split: 'equal', category: 'transport', comment: 'Taxi to Copenhagen Airport', date: '2026-11-20',
    shares: [[ANNA, 12500n, 12500n], [JONAS, 12500n, 12500n], [MARIA, 12500n, 12500n], [PETER, 12500n, 12500n]],
  }),
  expense('e-hotel', 't-thailand', {
    paidBy: ANNA, amountMinor: 1500000n, currency: 'THB', rate: '0.1950000000', baseAmountMinor: 292500n,
    split: 'equal', category: 'accommodation', comment: 'Riverside hotel, 3 nights', date: '2026-11-21',
    shares: [[ANNA, 375000n, 73125n], [JONAS, 375000n, 73125n], [MARIA, 375000n, 73125n], [PETER, 375000n, 73125n]],
  }),
  expense('e-dinner', 't-thailand', {
    paidBy: MARIA, amountMinor: 200000n, currency: 'THB', rate: '0.1950000000', baseAmountMinor: 39000n,
    split: 'equal', category: 'food_drinks', comment: 'Street food night market', date: '2026-11-21',
    // 2,000.00 / 3 = 666.67 + 666.67 + 666.66 — the leftover satang goes to the first ids.
    shares: [[ANNA, 66667n, 13000n], [MARIA, 66667n, 13000n], [PETER, 66666n, 13000n]],
  }),
  expense('e-flights', 't-thailand', {
    paidBy: PETER, amountMinor: 30000n, currency: 'EUR', rate: '7.4600000000', baseAmountMinor: 223800n,
    split: 'equal', category: 'transport', comment: 'Flights Bangkok → Krabi', date: '2026-11-24',
    shares: [[ANNA, 7500n, 55950n], [JONAS, 7500n, 55950n], [MARIA, 7500n, 55950n], [PETER, 7500n, 55950n]],
  }),
  expense('e-tour', 't-thailand', {
    paidBy: ANNA, amountMinor: 640000n, currency: 'THB', rate: '0.1950000000', baseAmountMinor: 124800n,
    split: 'custom', category: 'activities', comment: 'Phi Phi island tour + diving for Maria', date: '2026-11-27',
    shares: [[ANNA, 160000n, 31200n], [MARIA, 320000n, 62400n], [PETER, 160000n, 31200n]],
  }),
  expense('e-snacks', 't-thailand', {
    paidBy: JONAS, amountMinor: 45000n, currency: 'THB', rate: '0.1950000000', baseAmountMinor: 8775n,
    split: 'equal', category: 'food_drinks', comment: '7-Eleven snacks & water', date: '2026-12-02',
    // 87.75 DKK / 4 = 21.9375 → 21.94, 21.94, 21.94, 21.93
    shares: [[ANNA, 11250n, 2194n], [JONAS, 11250n, 2194n], [MARIA, 11250n, 2194n], [PETER, 11250n, 2193n]],
  }),
  expense('e-massage', 't-thailand', {
    paidBy: MARIA, amountMinor: 120000n, currency: 'THB', rate: '0.1950000000', baseAmountMinor: 23400n,
    split: 'equal', category: null, comment: 'Thai massage', date: '2026-12-06',
    shares: [[ANNA, 60000n, 11700n], [MARIA, 60000n, 11700n]],
  }),
  expense('e-apartment', 't-prague', {
    paidBy: PETER, amountMinor: 600000n, currency: 'CZK', rate: '0.2950000000', baseAmountMinor: 177000n,
    split: 'equal', category: 'accommodation', comment: 'Old Town apartment', date: '2026-10-09',
    shares: [[ANNA, 300000n, 88500n], [PETER, 300000n, 88500n]],
  }),
  expense('e-beer', 't-prague', {
    paidBy: ANNA, amountMinor: 184000n, currency: 'CZK', rate: '0.2950000000', baseAmountMinor: 54280n,
    split: 'equal', category: 'food_drinks', comment: 'Dinner & beer at U Fleků', date: '2026-10-10',
    shares: [[ANNA, 92000n, 27140n], [PETER, 92000n, 27140n]],
  }),
]

/** What fetchTripDetails would return for `viewerId`; throws not_found like the real API. */
export function fixtureTripDetails(tripId: string, viewerId: string = MOCK_CURRENT_USER.id): TripDetails {
  const trip = MOCK_TRIPS.find((t) => t.id === tripId)
  const members = MOCK_MEMBERS[tripId]
  if (!trip || !members?.some((m) => m.userId === viewerId)) {
    throw new AppError('not_found', "This trip doesn't exist or you don't have access to it.")
  }
  const expenses = MOCK_EXPENSES.filter((e) => e.tripId === tripId).sort((a, b) =>
    b.expenseDate.localeCompare(a.expenseDate),
  )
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
    hasExpenseHistory: expenses.length > 0,
  }
}

/** What fetchTrips would return for `viewerId`. */
export function fixtureTrips(viewerId: string = MOCK_CURRENT_USER.id): TripSummary[] {
  return MOCK_TRIPS.filter((t) => MOCK_MEMBERS[t.id]?.some((m) => m.userId === viewerId)).map((trip) => {
    const d = fixtureTripDetails(trip.id, viewerId)
    return {
      trip,
      members: d.members,
      totalMinor: d.totalMinor,
      expenseCount: d.expenses.length,
      myNetMinor: d.balances.find((b) => b.userId === viewerId)?.netMinor ?? 0n,
    }
  })
}
