import { describe, expect, it } from 'vitest'
import { allocate } from './allocate'

const amounts = (total: bigint, weights: bigint[]) =>
  allocate(
    total,
    weights.map((weight, i) => ({ key: `u${i}`, weight })),
  ).map((a) => a.amount)

describe('allocate', () => {
  it('always preserves the total (randomised)', () => {
    let seed = 42
    const next = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31)
    for (let run = 0; run < 500; run++) {
      const total = BigInt(next() % 1_000_000)
      const weights = Array.from({ length: 1 + (next() % 8) }, () => BigInt(next() % 1000))
      if (!weights.some((w) => w > 0n)) weights[0] = 1n
      const result = amounts(total, weights)
      expect(result.reduce((s, a) => s + a, 0n)).toBe(total)
      result.forEach((a) => expect(a >= 0n).toBe(true))
    }
  })

  it('no two equal-weight parts differ by more than 1 minor unit', () => {
    const result = amounts(1001n, [1n, 1n, 1n, 1n, 1n, 1n, 1n])
    const min = result.reduce((a, b) => (b < a ? b : a))
    const max = result.reduce((a, b) => (b > a ? b : a))
    expect(max - min <= 1n).toBe(true)
  })

  it('returns results in input order', () => {
    expect(allocate(10n, [{ key: 'z', weight: 1n }, { key: 'a', weight: 1n }, { key: 'm', weight: 1n }])).toEqual([
      { key: 'z', amount: 3n },
      { key: 'a', amount: 4n },
      { key: 'm', amount: 3n },
    ])
  })

  it.each([
    ['negative total', -1n, [{ key: 'a', weight: 1n }], 'The amount cannot be negative.'],
    ['nobody', 100n, [], 'Choose at least one person.'],
    ['duplicate person', 100n, [{ key: 'a', weight: 1n }, { key: 'a', weight: 1n }], 'Each person can only appear once in a split.'],
    ['negative weight', 100n, [{ key: 'a', weight: -1n }, { key: 'b', weight: 2n }], 'Shares cannot be negative.'],
    ['all zero weights', 100n, [{ key: 'a', weight: 0n }], 'At least one share must be greater than 0.'],
  ])('rejects %s', (_, total, parts, message) => {
    expect(() => allocate(total, parts)).toThrow(message)
  })
})
