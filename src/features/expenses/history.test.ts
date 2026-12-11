import { describe, expect, it } from 'vitest'
import type { ExpenseSnapshot } from './api'
import { describeChanges } from './history'

const names: Record<string, string> = { a: 'Anna', p: 'Peter', m: 'Maria' }
const nameOf = (id: string) => names[id] ?? 'Someone'

const before: ExpenseSnapshot = {
  paidBy: 'a', amountMinor: 45000n, currency: 'THB', exchangeRate: '0.1950000000', rateSource: 'auto',
  baseCurrency: 'DKK', baseAmountMinor: 8775n, splitMethod: 'equal', category: 'food_drinks', comment: null,
  expenseDate: '2026-11-29',
  splits: [
    { userId: 'a', shareMinor: 22500n, baseShareMinor: 4388n },
    { userId: 'p', shareMinor: 22500n, baseShareMinor: 4387n },
  ],
}

const plain = (lines: string[]) => lines.map((l) => l.replace(/[  ]/g, ' '))

describe('describeChanges', () => {
  it('lists every changed field in plain English', () => {
    const after: ExpenseSnapshot = {
      ...before, paidBy: 'p', amountMinor: 100000n, exchangeRate: '0.2000000000', baseAmountMinor: 20000n,
      category: 'activities', comment: 'Diving', expenseDate: '2026-11-30',
      splits: [...before.splits.map((s) => ({ ...s, shareMinor: 33333n })), { userId: 'm', shareMinor: 33334n, baseShareMinor: 6667n }],
    }
    expect(plain(describeChanges(before, after, nameOf))).toEqual([
      'Amount: THB 450.00 → THB 1,000.00',
      'Exchange rate: 0.195 → 0.20',
      'In DKK: DKK 87.75 → DKK 200.00',
      'Paid by: Anna → Peter',
      'Date: 29 Nov 2026 → 30 Nov 2026',
      'Category: Food & Drinks → Activities',
      'Comment: “Diving”',
      'Added to the split: Maria',
    ])
  })

  it('notices a switch to custom shares with the same people', () => {
    const after: ExpenseSnapshot = {
      ...before, splitMethod: 'custom',
      splits: [{ userId: 'a', shareMinor: 40000n, baseShareMinor: 7800n }, { userId: 'p', shareMinor: 5000n, baseShareMinor: 975n }],
    }
    expect(describeChanges(before, after, nameOf)).toEqual(['Now split by custom amounts'])
  })

  it('says so when nothing visible changed', () => {
    expect(describeChanges(before, before, nameOf)).toEqual(['No visible changes'])
  })
})
