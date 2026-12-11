import { describe, expect, it } from 'vitest'
import { getCurrency } from '@/lib/currencies'
import { calculateExpense } from '@/lib/money'
import { fixtureTripDetails, fixtureTrips, MOCK_EXPENSES, MOCK_MEMBERS, MOCK_TRIPS } from './fixtures'

// The fixtures must obey the same invariants the real database will enforce,
// otherwise the UI would be designed around impossible numbers.
describe('test fixture invariants', () => {
  it.each(MOCK_EXPENSES.map((e) => [e.id, e] as const))('%s: shares sum to the amounts', (_, e) => {
    expect(e.splits.reduce((s, x) => s + x.shareMinor, 0n)).toBe(e.amountMinor)
    expect(e.splits.reduce((s, x) => s + x.baseShareMinor, 0n)).toBe(e.baseAmountMinor)
  })

  it.each(MOCK_EXPENSES.map((e) => [e.id, e] as const))('%s: matches calculateExpense exactly', (_, e) => {
    const result = calculateExpense({
      amountMinor: e.amountMinor,
      currency: getCurrency(e.currency),
      baseCurrency: getCurrency(e.baseCurrency),
      rate: e.exchangeRate,
      split:
        e.splitMethod === 'equal'
          ? { method: 'equal', participantIds: e.splits.map((s) => s.userId) }
          : { method: 'custom', shares: e.splits.map(({ userId, shareMinor }) => ({ userId, shareMinor })) },
    })
    expect(result.baseAmountMinor).toBe(e.baseAmountMinor)
    expect(result.exchangeRate).toBe(e.exchangeRate)
    expect(result.splits).toEqual(e.splits)
  })

  it.each(MOCK_EXPENSES.map((e) => [e.id, e] as const))('%s: payer and split users are trip members', (_, e) => {
    const ids = new Set(MOCK_MEMBERS[e.tripId]?.map((m) => m.userId))
    expect(ids.has(e.paidBy)).toBe(true)
    for (const s of e.splits) expect(ids.has(s.userId)).toBe(true)
  })

  it.each(MOCK_TRIPS.map((t) => [t.id] as const))('%s: balances sum to zero and transfers settle them', (id) => {
    const d = fixtureTripDetails(id)
    expect(d.balances.reduce((s, b) => s + b.netMinor, 0n)).toBe(0n)
    const net = new Map(d.balances.map((b) => [b.userId, b.netMinor]))
    for (const t of d.transfers) {
      net.set(t.fromUserId, (net.get(t.fromUserId) ?? 0n) + t.amountMinor)
      net.set(t.toUserId, (net.get(t.toUserId) ?? 0n) - t.amountMinor)
    }
    for (const value of net.values()) expect(value).toBe(0n)
  })

  it('matches the hand-calculated Thailand balances and transfers', () => {
    const d = fixtureTripDetails('t-thailand')
    const net = Object.fromEntries(d.balances.map((b) => [b.userId, b.netMinor]))
    expect(net).toEqual({ 'u-anna': 217631n, 'u-peter': 35832n, 'u-maria': -168469n, 'u-jonas': -84994n })
    expect(d.totalMinor).toBe(762275n)
    expect(d.transfers).toEqual([
      { fromUserId: 'u-maria', toUserId: 'u-anna', amountMinor: 168469n },
      { fromUserId: 'u-jonas', toUserId: 'u-anna', amountMinor: 49162n },
      { fromUserId: 'u-jonas', toUserId: 'u-peter', amountMinor: 35832n },
    ])
  })

  it('behaves like the API for unknown trips and lists only the viewer\'s trips', () => {
    expect(() => fixtureTripDetails('t-unknown')).toThrow(expect.objectContaining({ kind: 'not_found' }))
    expect(fixtureTrips('u-jonas').map((s) => s.trip.id)).toEqual(['t-thailand', 't-italy'])
  })
})
