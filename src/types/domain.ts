/**
 * Domain model used by the UI.
 * Money is always `bigint` in minor units (øre, cents, satang) — never `number`.
 * Dates are ISO calendar dates ("2026-11-21"); timestamps are ISO strings.
 */
export type TripStatus = 'active' | 'archived'
export type MemberRole = 'owner' | 'member'
export type SplitMethod = 'equal' | 'custom'
export type RateSource = 'auto' | 'manual' | 'same'

export const EXPENSE_CATEGORIES = [
  'accommodation',
  'food_drinks',
  'transport',
  'activities',
  'shopping',
  'other',
] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

export interface CurrentUser {
  id: string
  displayName: string
}

export interface Trip {
  id: string
  name: string
  destination: string | null
  startDate: string
  endDate: string
  baseCurrency: string
  status: TripStatus
  createdBy: string
  createdAt: string
}

export interface TripMember {
  userId: string
  displayName: string
  role: MemberRole
  joinedAt: string
}

export interface ExpenseSplit {
  userId: string
  /** Share in the expense's original currency. */
  shareMinor: bigint
  /** Share in the trip's base currency. Shares always sum to the expense's baseAmountMinor. */
  baseShareMinor: bigint
}

export interface Expense {
  id: string
  tripId: string
  paidBy: string
  amountMinor: bigint
  currency: string
  /** Decimal string (base units per 1 original unit), e.g. "0.1950000000". Never a float. */
  exchangeRate: string
  rateSource: RateSource
  /** The day the automatic rate is for (null for manual or same-currency rates). */
  rateDate: string | null
  baseCurrency: string
  baseAmountMinor: bigint
  splitMethod: SplitMethod
  category: ExpenseCategory | null
  comment: string | null
  expenseDate: string
  createdBy: string
  createdAt: string
  /** Increases on every edit; sent back when saving so concurrent edits are detected. */
  version: number
  /** Set when the expense was deleted (it then no longer counts towards balances). */
  deletedAt: string | null
  splits: ExpenseSplit[]
}

export interface MemberBalance {
  userId: string
  paidMinor: bigint
  owedMinor: bigint
  /** paid − owed. Positive: should receive money. Negative: owes money. */
  netMinor: bigint
}

export interface Transfer {
  fromUserId: string
  toUserId: string
  amountMinor: bigint
}

/** Something a person wants to see or do on a trip (see CONTEXT.md). */
export interface Idea {
  id: string
  tripId: string
  title: string
  note: string | null
  url: string | null
  /** The author. May no longer be a member of the trip. */
  createdBy: string
  createdAt: string
  /** When the group marked it done; null while it's still open. */
  doneAt: string | null
}

export interface TripDetails {
  trip: Trip
  members: TripMember[]
  expenses: Expense[]
  balances: MemberBalance[]
  transfers: Transfer[]
  totalMinor: bigint
  /** True once any expense was ever added (even if deleted): the base currency is then locked. */
  hasExpenseHistory: boolean
}

export interface TripSummary {
  trip: Trip
  members: TripMember[]
  totalMinor: bigint
  expenseCount: number
  /** The current user's net balance in this trip. */
  myNetMinor: bigint
}
