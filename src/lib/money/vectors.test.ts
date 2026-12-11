import { describe, expect, it } from 'vitest'
import { allocate } from './allocate'
import { computeBalances } from './balances'
import { convertMinor, requireRate } from './rate'
import { simplifyDebts } from './simplify'
import vectors from './test-vectors.json'

describe('shared vectors: convertMinor', () => {
  it.each(vectors.convert.map((v) => [v.name, v] as const))('%s', (_, v) => {
    expect(convertMinor(BigInt(v.amount), v.fromUnits, v.toUnits, requireRate(v.rate))).toBe(BigInt(v.expected))
  })
})

describe('shared vectors: allocate', () => {
  it.each(vectors.allocate.map((v) => [v.name, v] as const))('%s', (_, v) => {
    const parts = Object.entries(v.weights).map(([key, w]) => ({ key, weight: BigInt(w) }))
    const result = Object.fromEntries(allocate(BigInt(v.total), parts).map((a) => [a.key, a.amount.toString()]))
    expect(result).toEqual(v.expected)
  })
})

describe('shared vectors: balances and suggested transfers', () => {
  it.each(vectors.balances.map((v) => [v.name, v] as const))('%s', (_, v) => {
    const expenses = v.expenses
      .filter((e) => !('deleted' in e && e.deleted))
      .map((e) => ({
        paidBy: e.paidBy,
        baseAmountMinor: BigInt(e.amount),
        splits: Object.entries(e.shares).map(([userId, share]) => ({
          userId,
          shareMinor: BigInt(share),
          baseShareMinor: BigInt(share),
        })),
      }))
    const balances = computeBalances(v.members, expenses)
    expect(Object.fromEntries(balances.map((b) => [b.userId, [b.paidMinor, b.owedMinor, b.netMinor].map(String)]))).toEqual(
      v.expected,
    )
    expect(simplifyDebts(balances).map((t) => [t.fromUserId, t.toUserId, t.amountMinor.toString()])).toEqual(v.transfers)
  })
})
