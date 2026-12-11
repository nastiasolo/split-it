import { describe, expect, it } from 'vitest'
import { calculateExpense, validateCustomShares, type ExpenseCalculationInput } from './split'

const DKK = { code: 'DKK', minorUnits: 2 }
const THB = { code: 'THB', minorUnits: 2 }
const EUR = { code: 'EUR', minorUnits: 2 }
const JPY = { code: 'JPY', minorUnits: 0 }

const base = (overrides: Partial<ExpenseCalculationInput>): ExpenseCalculationInput => ({
  amountMinor: 150000n,
  currency: DKK,
  baseCurrency: DKK,
  rate: '1',
  split: { method: 'equal', participantIds: ['anna', 'peter', 'maria'] },
  ...overrides,
})

const shares = (r: ReturnType<typeof calculateExpense>) =>
  Object.fromEntries(r.splits.map((s) => [s.userId, [s.shareMinor, s.baseShareMinor]]))

describe('equal split', () => {
  it('1. between two users', () => {
    const r = calculateExpense(base({ amountMinor: 100000n, split: { method: 'equal', participantIds: ['anna', 'peter'] } }))
    expect(shares(r)).toEqual({ anna: [50000n, 50000n], peter: [50000n, 50000n] })
  })

  it('2. between three users (spec example: 1,500 DKK → 500 each)', () => {
    const r = calculateExpense(base({}))
    expect(shares(r)).toEqual({ anna: [50000n, 50000n], peter: [50000n, 50000n], maria: [50000n, 50000n] })
  })

  it('3. with rounding: 100.00 DKK / 3 → 33.34 + 33.33 + 33.33, total preserved', () => {
    const r = calculateExpense(base({ amountMinor: 10000n }))
    expect(shares(r)).toEqual({ anna: [3334n, 3334n], maria: [3333n, 3333n], peter: [3333n, 3333n] })
  })

  it('rounding in a foreign currency keeps both totals exact', () => {
    // 2,000.00 THB / 3 at 0.195 → base 390.00 DKK
    const r = calculateExpense(base({ amountMinor: 200000n, currency: THB, rate: '0.195' }))
    expect(r.baseAmountMinor).toBe(39000n)
    expect(r.splits.reduce((s, x) => s + x.shareMinor, 0n)).toBe(200000n)
    expect(r.splits.reduce((s, x) => s + x.baseShareMinor, 0n)).toBe(39000n)
  })

  it('zero-decimal currency splits in whole units', () => {
    const r = calculateExpense(
      base({ amountMinor: 1000n, currency: JPY, rate: '0.045', split: { method: 'equal', participantIds: ['a', 'b', 'c'] } }),
    )
    expect(r.splits.map((s) => s.shareMinor)).toEqual([334n, 333n, 333n])
    expect(r.baseAmountMinor).toBe(4500n) // 1,000 JPY × 0.045 = 45.00 DKK
  })

  it('a single participant pays the whole amount', () => {
    const r = calculateExpense(base({ split: { method: 'equal', participantIds: ['maria'] } }))
    expect(shares(r)).toEqual({ maria: [150000n, 150000n] })
  })
})

describe('custom split', () => {
  it('4. custom amounts (spec example: 1,000 / 300 / 200)', () => {
    const r = calculateExpense(
      base({
        split: {
          method: 'custom',
          shares: [
            { userId: 'anna', shareMinor: 100000n },
            { userId: 'peter', shareMinor: 30000n },
            { userId: 'maria', shareMinor: 20000n },
          ],
        },
      }),
    )
    expect(shares(r)).toEqual({ anna: [100000n, 100000n], peter: [30000n, 30000n], maria: [20000n, 20000n] })
    expect(r.splitMethod).toBe('custom')
  })

  it('base shares follow original shares proportionally, summing exactly', () => {
    // 100.00 EUR split 33.33 / 33.33 / 33.34 at 7.46 → 746.00 DKK
    const r = calculateExpense(
      base({
        amountMinor: 10000n,
        currency: EUR,
        rate: '7.46',
        split: {
          method: 'custom',
          shares: [
            { userId: 'a', shareMinor: 3333n },
            { userId: 'b', shareMinor: 3333n },
            { userId: 'c', shareMinor: 3334n },
          ],
        },
      }),
    )
    expect(r.baseAmountMinor).toBe(74600n)
    // Exact: 24864.18 / 24864.18 / 24871.64 → the leftover øre goes to the largest remainder (c).
    expect(r.splits.map((s) => s.baseShareMinor)).toEqual([24864n, 24864n, 24872n])
    expect(r.splits.reduce((s, x) => s + x.baseShareMinor, 0n)).toBe(74600n)
  })

  it('allows a zero share for someone included in the split', () => {
    const r = calculateExpense(
      base({ split: { method: 'custom', shares: [{ userId: 'a', shareMinor: 150000n }, { userId: 'b', shareMinor: 0n }] } }),
    )
    expect(shares(r)).toEqual({ a: [150000n, 150000n], b: [0n, 0n] })
  })
})

describe('validateCustomShares', () => {
  const s = (...values: bigint[]) => values.map((shareMinor, i) => ({ userId: `u${i}`, shareMinor }))
  it.each([
    ['exact', s(100n, 50n), null],
    ['too little', s(100n, 49n), 'The shares add up to less than the total.'],
    ['too much (off by 1 minor unit)', s(100n, 51n), 'The shares add up to more than the total.'],
    ['negative', s(160n, -10n), 'Shares cannot be negative.'],
    ['empty', [], 'Choose at least one person.'],
    ['all zero', s(0n, 0n), 'At least one share must be greater than 0.'],
  ])('%s', (_, input, expected) => {
    expect(validateCustomShares(150n, input)).toBe(expected)
  })

  it('rejects the same person twice', () => {
    expect(validateCustomShares(2n, [{ userId: 'a', shareMinor: 1n }, { userId: 'a', shareMinor: 1n }])).toBe(
      'Each person can only appear once in a split.',
    )
  })
})

describe('invalid expenses', () => {
  it.each([
    ['zero amount', base({ amountMinor: 0n }), 'The amount must be greater than 0.'],
    ['negative amount', base({ amountMinor: -100n }), 'The amount must be greater than 0.'],
    ['zero rate', base({ currency: THB, rate: '0' }), 'The exchange rate must be greater than 0.'],
    ['rate ≠ 1 in base currency', base({ rate: '1.1' }), 'The exchange rate must be 1 when the expense is in the base currency.'],
    ['no participants', base({ split: { method: 'equal', participantIds: [] } }), 'Choose at least one person.'],
    [
      'custom shares not adding up',
      base({ split: { method: 'custom', shares: [{ userId: 'a', shareMinor: 1n }] } }),
      'The shares add up to less than the total.',
    ],
    ['converts to 0', base({ amountMinor: 1n, currency: THB, rate: '0.1' }), 'This amount is too small to convert to the base currency.'],
  ])('rejects %s', (_, input, message) => {
    expect(() => calculateExpense(input)).toThrow(message)
  })
})
