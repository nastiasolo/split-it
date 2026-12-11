import { describe, expect, it } from 'vitest'
import type { Transfer } from '@/types/domain'
import { simplifyDebts } from './simplify'

const bal = (entries: Record<string, bigint>) => Object.entries(entries).map(([userId, netMinor]) => ({ userId, netMinor }))

function settle(balances: Array<{ userId: string; netMinor: bigint }>, transfers: Transfer[]) {
  const net = new Map(balances.map((b) => [b.userId, b.netMinor]))
  for (const t of transfers) {
    net.set(t.fromUserId, (net.get(t.fromUserId) ?? 0n) + t.amountMinor)
    net.set(t.toUserId, (net.get(t.toUserId) ?? 0n) - t.amountMinor)
  }
  return [...net.values()]
}

describe('simplifyDebts (requirement 9)', () => {
  it('spec scenario: Maria and Peter both pay Anna', () => {
    expect(simplifyDebts(bal({ anna: 70000n, peter: -20000n, maria: -50000n }))).toEqual([
      { fromUserId: 'maria', toUserId: 'anna', amountMinor: 50000n },
      { fromUserId: 'peter', toUserId: 'anna', amountMinor: 20000n },
    ])
  })

  it('one debtor, two creditors', () => {
    expect(simplifyDebts(bal({ anna: 70000n, peter: 20000n, maria: -90000n }))).toEqual([
      { fromUserId: 'maria', toUserId: 'anna', amountMinor: 70000n },
      { fromUserId: 'maria', toUserId: 'peter', amountMinor: 20000n },
    ])
  })

  it('replaces a chain of debts with one transfer', () => {
    // A owes B 10, B owes C 10 → net: A −10, B 0, C +10 → just A pays C.
    expect(simplifyDebts(bal({ a: -1000n, b: 0n, c: 1000n }))).toEqual([
      { fromUserId: 'a', toUserId: 'c', amountMinor: 1000n },
    ])
  })

  it('matches the hand-calculated Thailand transfers', () => {
    expect(simplifyDebts(bal({ 'u-anna': 217631n, 'u-peter': 35832n, 'u-maria': -168469n, 'u-jonas': -84994n }))).toEqual([
      { fromUserId: 'u-maria', toUserId: 'u-anna', amountMinor: 168469n },
      { fromUserId: 'u-jonas', toUserId: 'u-anna', amountMinor: 49162n },
      { fromUserId: 'u-jonas', toUserId: 'u-peter', amountMinor: 35832n },
    ])
  })

  it('everyone settled → no transfers', () => {
    expect(simplifyDebts(bal({ a: 0n, b: 0n }))).toEqual([])
    expect(simplifyDebts([])).toEqual([])
  })

  it('handles 1 minor unit precisely', () => {
    expect(simplifyDebts(bal({ a: 1n, b: -1n }))).toEqual([{ fromUserId: 'b', toUserId: 'a', amountMinor: 1n }])
  })

  it('is deterministic regardless of input order', () => {
    const input = bal({ a: 500n, b: 500n, c: -500n, d: -500n })
    expect(simplifyDebts([...input].reverse())).toEqual(simplifyDebts(input))
  })

  it('refuses balances that do not sum to zero (corrupted data)', () => {
    expect(() => simplifyDebts(bal({ a: 100n, b: -99n }))).toThrow('Balances do not add up to zero.')
  })

  it('randomised: always settles exactly, ≤ n−1 transfers, nobody both pays and receives', () => {
    let seed = 7
    const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31)
    for (let run = 0; run < 300; run++) {
      const n = 2 + (next() % 9)
      const nets = Array.from({ length: n - 1 }, () => BigInt((next() % 200001) - 100000))
      nets.push(-nets.reduce((s, x) => s + x, 0n))
      const balances = nets.map((netMinor, i) => ({ userId: `u${i}`, netMinor }))

      const transfers = simplifyDebts(balances)
      settle(balances, transfers).forEach((v) => expect(v).toBe(0n))
      const nonZero = balances.filter((b) => b.netMinor !== 0n).length
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1))
      transfers.forEach((t) => expect(t.amountMinor > 0n).toBe(true))
      const payers = new Set(transfers.map((t) => t.fromUserId))
      transfers.forEach((t) => expect(payers.has(t.toUserId)).toBe(false))
    }
  })
})
