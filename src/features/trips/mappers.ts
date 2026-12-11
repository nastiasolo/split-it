/**
 * Database rows → domain objects.
 *
 * Money columns are selected as text (`amount_minor::text`) because PostgREST
 * serialises bigint as a JSON number, which silently loses precision above 2^53.
 * Here they become real `bigint`s; anything malformed throws instead of guessing.
 */
import { EXPENSE_CATEGORIES } from '@/types/domain'
import type {
  Expense,
  ExpenseCategory,
  MemberBalance,
  MemberRole,
  RateSource,
  SplitMethod,
  Trip,
  TripMember,
  TripStatus,
} from '@/types/domain'

/** Columns for Trip, in select() syntax. */
export const TRIP_COLUMNS = 'id, name, destination, start_date, end_date, base_currency, status, created_by, created_at'

/** Columns for TripMember (with the display name from profiles). */
export const MEMBER_COLUMNS = 'user_id, role, joined_at, profiles(display_name)'

/** Columns for Expense including its splits. */
export const EXPENSE_COLUMNS =
  'id, trip_id, paid_by, amount_minor::text, currency, exchange_rate::text, rate_source, rate_date, base_currency, ' +
  'base_amount_minor::text, split_method, category, comment, expense_date, created_by, created_at, version, deleted_at, ' +
  'expense_splits(user_id, share_minor::text, base_share_minor::text)'

export interface TripRow {
  id: string
  name: string
  destination: string | null
  start_date: string
  end_date: string
  base_currency: string
  status: string
  created_by: string
  created_at: string
}

export interface MemberRow {
  user_id: string
  role: string
  joined_at: string
  profiles: { display_name: string } | null
}

export interface SplitRow {
  user_id: string
  share_minor: string
  base_share_minor: string
}

export interface ExpenseRow {
  id: string
  trip_id: string
  paid_by: string
  amount_minor: string
  currency: string
  exchange_rate: string
  rate_source: string
  rate_date: string | null
  base_currency: string
  base_amount_minor: string
  split_method: string
  category: string | null
  comment: string | null
  expense_date: string
  created_by: string
  created_at: string
  version: number
  deleted_at: string | null
  expense_splits: SplitRow[]
}

/** A row of get_trip_balances (money selected as text). */
export interface BalanceRow {
  user_id: string
  paid_minor: string
  owed_minor: string
  net_minor: string
}

export function toBalance(row: BalanceRow): MemberBalance {
  return {
    userId: row.user_id,
    paidMinor: parseBigint(row.paid_minor, 'paid_minor'),
    owedMinor: parseBigint(row.owed_minor, 'owed_minor'),
    netMinor: parseBigint(row.net_minor, 'net_minor'),
  }
}

/** Parses an integer string from the database. Rejects anything that isn't a plain integer. */
export function parseBigint(value: string, field: string): bigint {
  if (!/^-?\d+$/.test(value)) throw new Error(`Invalid integer in ${field}: ${JSON.stringify(value)}`)
  return BigInt(value)
}

function oneOf<T extends string>(value: string, allowed: readonly T[], field: string): T {
  if ((allowed as readonly string[]).includes(value)) return value as T
  throw new Error(`Unexpected ${field}: ${JSON.stringify(value)}`)
}

export function toTrip(row: TripRow): Trip {
  return {
    id: row.id,
    name: row.name,
    destination: row.destination,
    startDate: row.start_date,
    endDate: row.end_date,
    baseCurrency: row.base_currency,
    status: oneOf<TripStatus>(row.status, ['active', 'archived'], 'trip status'),
    createdBy: row.created_by,
    createdAt: row.created_at,
  }
}

export function toMember(row: MemberRow): TripMember {
  return {
    userId: row.user_id,
    displayName: row.profiles?.display_name ?? 'Unknown traveller',
    role: oneOf<MemberRole>(row.role, ['owner', 'member'], 'member role'),
    joinedAt: row.joined_at,
  }
}

/** Owner first, then by join date: a stable order for every list of people. */
export function sortMembers(members: TripMember[]): TripMember[] {
  return [...members].sort((a, b) => {
    if (a.role !== b.role) return a.role === 'owner' ? -1 : 1
    return a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId)
  })
}

export function toExpense(row: ExpenseRow): Expense {
  const category =
    row.category === null ? null : oneOf<ExpenseCategory>(row.category, EXPENSE_CATEGORIES, 'expense category')
  return {
    id: row.id,
    tripId: row.trip_id,
    paidBy: row.paid_by,
    amountMinor: parseBigint(row.amount_minor, 'amount_minor'),
    currency: row.currency,
    exchangeRate: row.exchange_rate,
    rateSource: oneOf<RateSource>(row.rate_source, ['auto', 'manual', 'same'], 'rate source'),
    rateDate: row.rate_date,
    baseCurrency: row.base_currency,
    baseAmountMinor: parseBigint(row.base_amount_minor, 'base_amount_minor'),
    splitMethod: oneOf<SplitMethod>(row.split_method, ['equal', 'custom'], 'split method'),
    category,
    comment: row.comment,
    expenseDate: row.expense_date,
    createdBy: row.created_by,
    createdAt: row.created_at,
    version: row.version,
    deletedAt: row.deleted_at,
    splits: row.expense_splits
      .map((s) => ({
        userId: s.user_id,
        shareMinor: parseBigint(s.share_minor, 'share_minor'),
        baseShareMinor: parseBigint(s.base_share_minor, 'base_share_minor'),
      }))
      .sort((a, b) => a.userId.localeCompare(b.userId)),
  }
}

/** Newest first; same-day expenses by creation time. */
export function compareExpensesNewestFirst(a: Expense, b: Expense): number {
  return b.expenseDate.localeCompare(a.expenseDate) || b.createdAt.localeCompare(a.createdAt)
}
