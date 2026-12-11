import type { ExpenseSplit, SplitMethod } from '@/types/domain'
import { allocate } from './allocate'
import { MoneyError } from './errors'
import { convertMinor, requireRate } from './rate'

interface CurrencyRef {
  code: string
  minorUnits: number
}

export type SplitRequest =
  | { method: 'equal'; participantIds: string[] }
  | { method: 'custom'; shares: Array<{ userId: string; shareMinor: bigint }> }

export interface ExpenseCalculationInput {
  amountMinor: bigint
  currency: CurrencyRef
  baseCurrency: CurrencyRef
  /** Base units per 1 unit of `currency`. Must be 1 when the currencies are the same. */
  rate: string
  split: SplitRequest
}

export interface ExpenseCalculation {
  splitMethod: SplitMethod
  exchangeRate: string
  baseAmountMinor: bigint
  splits: ExpenseSplit[]
}

/**
 * Checks custom shares against the total. Returns a user-facing error or null.
 * Shares are in the expense's ORIGINAL currency and must add up exactly.
 */
export function validateCustomShares(
  amountMinor: bigint,
  shares: Array<{ userId: string; shareMinor: bigint }>,
): string | null {
  if (shares.length === 0) return 'Choose at least one person.'
  if (new Set(shares.map((s) => s.userId)).size !== shares.length) {
    return 'Each person can only appear once in a split.'
  }
  if (shares.some((s) => s.shareMinor < 0n)) return 'Shares cannot be negative.'
  const sum = shares.reduce((total, s) => total + s.shareMinor, 0n)
  if (sum === 0n) return 'At least one share must be greater than 0.'
  if (sum !== amountMinor) {
    return sum < amountMinor ? 'The shares add up to less than the total.' : 'The shares add up to more than the total.'
  }
  return null
}

/**
 * Computes everything stored for an expense: converted amount and per-person shares
 * in both currencies.
 *
 * Base-currency shares are NOT converted one by one (that would drift by a few øre).
 * The total is converted once, then divided in proportion to the original shares,
 * so Σ base shares = base amount, always — which is what keeps every trip's
 * balances summing to exactly zero.
 */
export function calculateExpense(input: ExpenseCalculationInput): ExpenseCalculation {
  const { amountMinor, currency, baseCurrency, split } = input
  if (amountMinor <= 0n) throw new MoneyError('The amount must be greater than 0.')

  const rate = requireRate(input.rate)
  if (currency.code === baseCurrency.code && rate.normalized !== '1.0000000000') {
    throw new MoneyError('The exchange rate must be 1 when the expense is in the base currency.')
  }

  const originalShares =
    split.method === 'equal'
      ? allocate(
          amountMinor,
          split.participantIds.map((id) => ({ key: id, weight: 1n })),
        ).map((a) => ({ userId: a.key, shareMinor: a.amount }))
      : split.shares

  if (split.method === 'custom') {
    const error = validateCustomShares(amountMinor, split.shares)
    if (error) throw new MoneyError(error)
  }

  const baseAmountMinor = convertMinor(amountMinor, currency.minorUnits, baseCurrency.minorUnits, rate)
  if (baseAmountMinor === 0n) {
    throw new MoneyError('This amount is too small to convert to the base currency.')
  }

  const baseShares = allocate(
    baseAmountMinor,
    originalShares.map((s) => ({ key: s.userId, weight: s.shareMinor })),
  )

  return {
    splitMethod: split.method,
    exchangeRate: rate.normalized,
    baseAmountMinor,
    splits: originalShares.map((s, i) => ({
      userId: s.userId,
      shareMinor: s.shareMinor,
      baseShareMinor: baseShares[i]?.amount ?? 0n,
    })),
  }
}
