/**
 * Trip data access (Supabase).
 *
 * Reads go straight to the tables: Row Level Security decides what each user sees,
 * so these queries never filter by "my trips" themselves. Membership changes go
 * through RPCs (remove_trip_member, leave_trip) because clients can't write
 * trip_members directly.
 */
import { AppError, toAppError } from '@/lib/errors'
import { computeBalances, simplifyDebts } from '@/lib/money'
import { getSupabase } from '@/lib/supabase'
import type { TripDetails, TripStatus, TripSummary } from '@/types/domain'
import {
  EXPENSE_COLUMNS,
  MEMBER_COLUMNS,
  TRIP_COLUMNS,
  compareExpensesNewestFirst,
  parseBigint,
  sortMembers,
  toExpense,
  toMember,
  toTrip,
  type ExpenseRow,
  type MemberRow,
  type TripRow,
} from './mappers'

const NOT_FOUND_MESSAGE = "This trip doesn't exist or you don't have access to it."
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface TripListRow extends TripRow {
  trip_members: MemberRow[]
  expenses: {
    paid_by: string
    base_amount_minor: string
    expense_splits: { user_id: string; base_share_minor: string }[]
  }[]
}

/** Every trip the current user belongs to, with totals and their own balance. */
export async function fetchTrips(currentUserId: string): Promise<TripSummary[]> {
  const { data, error } = await getSupabase()
    .from('trips')
    .select(
      `${TRIP_COLUMNS}, trip_members(${MEMBER_COLUMNS}), ` +
        'expenses(paid_by, base_amount_minor::text, expense_splits(user_id, base_share_minor::text))',
    )
    .is('expenses.deleted_at', null)
    .order('start_date', { ascending: false })
    .overrideTypes<TripListRow[], { merge: false }>()
  if (error) throw toAppError(error)

  return data.map((row) => {
    let totalMinor = 0n
    let myNetMinor = 0n
    for (const e of row.expenses) {
      const amount = parseBigint(e.base_amount_minor, 'base_amount_minor')
      totalMinor += amount
      if (e.paid_by === currentUserId) myNetMinor += amount
      for (const s of e.expense_splits) {
        if (s.user_id === currentUserId) myNetMinor -= parseBigint(s.base_share_minor, 'base_share_minor')
      }
    }
    return {
      trip: toTrip(row),
      members: sortMembers(row.trip_members.map(toMember)),
      totalMinor,
      expenseCount: row.expenses.length,
      myNetMinor,
    }
  })
}

/** All data for one trip. Not-a-member and doesn't-exist look the same (no existence leak). */
export async function fetchTripDetails(tripId: string): Promise<TripDetails> {
  if (!UUID_RE.test(tripId)) throw new AppError('not_found', NOT_FOUND_MESSAGE)
  const supabase = getSupabase()

  const [tripRes, membersRes, expensesRes, historyRes] = await Promise.all([
    supabase.from('trips').select(TRIP_COLUMNS).eq('id', tripId).maybeSingle().overrideTypes<TripRow | null, { merge: false }>(),
    supabase.from('trip_members').select(MEMBER_COLUMNS).eq('trip_id', tripId).overrideTypes<MemberRow[], { merge: false }>(),
    supabase
      .from('expenses')
      .select(EXPENSE_COLUMNS)
      .eq('trip_id', tripId)
      .is('deleted_at', null)
      .overrideTypes<ExpenseRow[], { merge: false }>(),
    // Includes deleted expenses: the database locks the base currency once any expense existed.
    supabase.from('expenses').select('id', { count: 'exact', head: true }).eq('trip_id', tripId),
  ])
  for (const res of [tripRes, membersRes, expensesRes, historyRes]) {
    if (res.error) throw toAppError(res.error)
  }
  if (!tripRes.data) throw new AppError('not_found', NOT_FOUND_MESSAGE)

  const members = sortMembers((membersRes.data ?? []).map(toMember))
  const expenses = (expensesRes.data ?? []).map(toExpense).sort(compareExpensesNewestFirst)
  // Phase 7 moves this calculation into the database (get_trip_balances).
  const balances = computeBalances(
    members.map((m) => m.userId),
    expenses,
  )
  return {
    trip: toTrip(tripRes.data),
    members,
    expenses,
    balances,
    transfers: simplifyDebts(balances),
    totalMinor: expenses.reduce((sum, e) => sum + e.baseAmountMinor, 0n),
    hasExpenseHistory: (historyRes.count ?? 0) > 0,
  }
}

export interface TripInput {
  name: string
  destination: string | null
  startDate: string
  endDate: string
  baseCurrency: string
}

function toTripColumns(input: TripInput) {
  return {
    name: input.name,
    destination: input.destination,
    start_date: input.startDate,
    end_date: input.endDate,
    base_currency: input.baseCurrency,
  }
}

/** Creates a trip; the database makes the creator its owner. Returns the new trip's id. */
export async function createTrip(input: TripInput): Promise<string> {
  const { data, error } = await getSupabase().from('trips').insert(toTripColumns(input)).select('id').single()
  if (error) throw toAppError(error)
  return data.id
}

export async function updateTrip(tripId: string, input: TripInput): Promise<void> {
  const { error, count } = await getSupabase()
    .from('trips')
    .update(toTripColumns(input), { count: 'exact' })
    .eq('id', tripId)
  if (error) throw toAppError(error)
  // RLS hides rows you can't update, so "0 rows" means no permission rather than an error.
  if (count === 0) throw new AppError('forbidden', 'Only the trip owner can change trip settings.')
}

export async function setTripStatus(tripId: string, status: TripStatus): Promise<void> {
  const { error, count } = await getSupabase().from('trips').update({ status }, { count: 'exact' }).eq('id', tripId)
  if (error) throw toAppError(error)
  if (count === 0) throw new AppError('forbidden', 'Only the trip owner can archive or restore the trip.')
}

export async function removeMember(tripId: string, userId: string): Promise<void> {
  const { error } = await getSupabase().rpc('remove_trip_member', { p_trip_id: tripId, p_user_id: userId })
  if (error) throw toAppError(error)
}

export async function leaveTrip(tripId: string): Promise<void> {
  const { error } = await getSupabase().rpc('leave_trip', { p_trip_id: tripId })
  if (error) throw toAppError(error)
}
