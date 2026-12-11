/**
 * Expense data access (Supabase).
 *
 * Writes go through RPCs that recalculate everything on the server: the client only sends
 * what the person entered. Money is sent as strings — JSON numbers can't hold a bigint
 * exactly — and Postgres reads them straight into bigint/numeric parameters.
 */
import { EXPENSE_COLUMNS, toExpense, type ExpenseRow } from '@/features/trips/mappers'
import { AppError, toAppError } from '@/lib/errors'
import { getSupabase } from '@/lib/supabase'
import type { Expense, ExpenseCategory, RateSource, SplitMethod } from '@/types/domain'

/** What the person entered, validated in the form. The server derives everything else. */
export interface ExpenseInput {
  paidBy: string
  amountMinor: bigint
  currency: string
  /** Normalised decimal string, e.g. "0.1950000000". */
  exchangeRate: string
  rateSource: RateSource
  rateDate: string | null
  splitMethod: SplitMethod
  participants: string[]
  /** Custom split only: one share per participant, same order, in the expense's currency. */
  shares: bigint[] | null
  category: ExpenseCategory | null
  comment: string | null
  expenseDate: string
}

/** One entry of an expense's change history. */
export interface ExpenseSnapshot {
  paidBy: string
  amountMinor: bigint
  currency: string
  exchangeRate: string
  rateSource: string
  baseCurrency: string
  baseAmountMinor: bigint
  splitMethod: string
  category: string | null
  comment: string | null
  expenseDate: string
  splits: { userId: string; shareMinor: bigint; baseShareMinor: bigint }[]
}

export interface ExpenseHistoryEntry {
  id: number
  action: 'create' | 'update' | 'delete'
  changedBy: string | null
  createdAt: string
  oldValues: ExpenseSnapshot | null
  newValues: ExpenseSnapshot | null
}

const NOT_FOUND = "This expense doesn't exist or you don't have access to it."

// The generated types call bigint/numeric parameters `number`; we deliberately send exact strings.
type RpcNumber = number

function toRpcArgs(input: ExpenseInput) {
  return {
    p_paid_by: input.paidBy,
    p_amount_minor: input.amountMinor.toString() as unknown as RpcNumber,
    p_currency: input.currency,
    p_exchange_rate: input.exchangeRate as unknown as RpcNumber,
    p_rate_source: input.rateSource,
    p_rate_date: input.rateDate as string,
    p_split_method: input.splitMethod,
    p_participants: input.participants,
    p_shares: (input.shares?.map((s) => s.toString()) ?? null) as unknown as RpcNumber[],
    p_category: input.category as string,
    p_comment: input.comment as string,
    p_expense_date: input.expenseDate,
  }
}

export async function createExpense(tripId: string, input: ExpenseInput): Promise<string> {
  const { data, error } = await getSupabase().rpc('create_expense', { p_trip_id: tripId, ...toRpcArgs(input) })
  if (error) throw toAppError(error)
  return data
}

export async function updateExpense(expenseId: string, expectedVersion: number, input: ExpenseInput): Promise<void> {
  const { error } = await getSupabase().rpc('update_expense', {
    p_expense_id: expenseId,
    p_expected_version: expectedVersion,
    ...toRpcArgs(input),
  })
  if (error) throw toAppError(error)
}

export async function deleteExpense(expenseId: string, expectedVersion: number): Promise<void> {
  const { error } = await getSupabase().rpc('delete_expense', {
    p_expense_id: expenseId,
    p_expected_version: expectedVersion,
  })
  if (error) throw toAppError(error)
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** One expense, including deleted ones (their details and history stay viewable). */
export async function fetchExpense(tripId: string, expenseId: string): Promise<Expense> {
  if (!UUID_RE.test(expenseId)) throw new AppError('not_found', NOT_FOUND)
  const { data, error } = await getSupabase()
    .from('expenses')
    .select(EXPENSE_COLUMNS)
    .eq('id', expenseId)
    .eq('trip_id', tripId)
    .maybeSingle()
    .overrideTypes<ExpenseRow | null, { merge: false }>()
  if (error) throw toAppError(error)
  if (!data) throw new AppError('not_found', NOT_FOUND)
  return toExpense(data)
}

interface SnapshotJson {
  paid_by: string
  amount_minor: string
  currency: string
  exchange_rate: string
  rate_source: string
  base_currency: string
  base_amount_minor: string
  split_method: string
  category: string | null
  comment: string | null
  expense_date: string
  splits: { user_id: string; share_minor: string; base_share_minor: string }[]
}

/** Parses an audit snapshot. Returns null for missing or unrecognised data. */
export function parseSnapshot(value: unknown): ExpenseSnapshot | null {
  if (typeof value !== 'object' || value === null || !('amount_minor' in value)) return null
  const v = value as SnapshotJson
  const int = (s: string) => (/^-?\d+$/.test(s) ? BigInt(s) : 0n)
  return {
    paidBy: v.paid_by,
    amountMinor: int(v.amount_minor),
    currency: v.currency,
    exchangeRate: v.exchange_rate,
    rateSource: v.rate_source,
    baseCurrency: v.base_currency,
    baseAmountMinor: int(v.base_amount_minor),
    splitMethod: v.split_method,
    category: v.category,
    comment: v.comment,
    expenseDate: v.expense_date,
    splits: (v.splits ?? []).map((s) => ({
      userId: s.user_id,
      shareMinor: int(s.share_minor),
      baseShareMinor: int(s.base_share_minor),
    })),
  }
}

/** The change history of an expense, oldest first. */
export async function fetchExpenseHistory(expenseId: string): Promise<ExpenseHistoryEntry[]> {
  const { data, error } = await getSupabase()
    .from('expense_audit_log')
    .select('id, action, changed_by, created_at, old_values, new_values')
    .eq('expense_id', expenseId)
    .order('created_at', { ascending: true })
    .order('id', { ascending: true })
  if (error) throw toAppError(error)
  return data.map((r) => ({
    id: r.id,
    action: r.action as ExpenseHistoryEntry['action'],
    changedBy: r.changed_by,
    createdAt: r.created_at,
    oldValues: parseSnapshot(r.old_values),
    newValues: parseSnapshot(r.new_values),
  }))
}
