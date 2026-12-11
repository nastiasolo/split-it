/**
 * Trip data access (Supabase).
 *
 * Reads go straight to the tables: Row Level Security decides what each user sees,
 * so these queries never filter by "my trips" themselves. Membership changes go
 * through RPCs (remove_trip_member, leave_trip) because clients can't write
 * trip_members directly.
 */
import { AppError, toAppError } from '@/lib/errors'
import { simplifyDebts } from '@/lib/money'
import { getSupabase } from '@/lib/supabase'
import type { TripDetails, TripStatus, TripSummary } from '@/types/domain'
import {
  EXPENSE_COLUMNS,
  MEMBER_COLUMNS,
  TRIP_COLUMNS,
  compareExpensesNewestFirst,
  parseBigint,
  sortMembers,
  toBalance,
  toExpense,
  toMember,
  toTrip,
  type BalanceRow,
  type ExpenseRow,
  type MemberRow,
  type TripRow,
} from './mappers'

const NOT_FOUND_MESSAGE = "This trip doesn't exist or you don't have access to it."
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

interface TripListRow extends TripRow {
  trip_members: MemberRow[]
}

interface SummaryRow {
  trip_id: string
  expense_count: number
  total_minor: string
  my_net_minor: string
}

/** Every trip the current user belongs to, with totals and their own balance (from the database). */
export async function fetchTrips(): Promise<TripSummary[]> {
  const supabase = getSupabase()
  const [tripsRes, summariesRes] = await Promise.all([
    supabase
      .from('trips')
      .select(`${TRIP_COLUMNS}, trip_members(${MEMBER_COLUMNS})`)
      .order('start_date', { ascending: false })
      .overrideTypes<TripListRow[], { merge: false }>(),
    supabase
      .rpc('get_my_trip_summaries')
      .select('trip_id, expense_count, total_minor::text, my_net_minor::text')
      .overrideTypes<SummaryRow[], { merge: false }>(),
  ])
  if (tripsRes.error) throw toAppError(tripsRes.error)
  if (summariesRes.error) throw toAppError(summariesRes.error)

  const summaries = new Map(summariesRes.data.map((r) => [r.trip_id, r]))
  return tripsRes.data.map((row) => {
    const summary = summaries.get(row.id)
    return {
      trip: toTrip(row),
      members: sortMembers(row.trip_members.map(toMember)),
      totalMinor: summary ? parseBigint(summary.total_minor, 'total_minor') : 0n,
      expenseCount: summary?.expense_count ?? 0,
      myNetMinor: summary ? parseBigint(summary.my_net_minor, 'my_net_minor') : 0n,
    }
  })
}

/** All data for one trip. Not-a-member and doesn't-exist look the same (no existence leak). */
export async function fetchTripDetails(tripId: string): Promise<TripDetails> {
  if (!UUID_RE.test(tripId)) throw new AppError('not_found', NOT_FOUND_MESSAGE)
  const supabase = getSupabase()

  const [tripRes, membersRes, expensesRes, historyRes, balancesRes] = await Promise.all([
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
    // Balances are calculated by the database from the stored rows.
    supabase
      .rpc('get_trip_balances', { p_trip_id: tripId })
      .select('user_id, paid_minor::text, owed_minor::text, net_minor::text')
      .overrideTypes<BalanceRow[], { merge: false }>(),
  ])
  for (const res of [tripRes, membersRes, expensesRes, historyRes, balancesRes]) {
    if (res.error) throw toAppError(res.error)
  }
  if (!tripRes.data) throw new AppError('not_found', NOT_FOUND_MESSAGE)

  const members = sortMembers((membersRes.data ?? []).map(toMember))
  const expenses = (expensesRes.data ?? []).map(toExpense).sort(compareExpensesNewestFirst)
  const order = new Map(members.map((m, i) => [m.userId, i]))
  const balances = (balancesRes.data ?? [])
    .map(toBalance)
    .sort((a, b) => (order.get(a.userId) ?? Infinity) - (order.get(b.userId) ?? Infinity))
  return {
    trip: toTrip(tripRes.data),
    members,
    expenses,
    balances,
    // Suggested transfers are display-only, so they're worked out here from the database balances.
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
