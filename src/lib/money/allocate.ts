import { MoneyError } from './errors'

export interface Weighted {
  key: string
  weight: bigint
}

export interface Allocation {
  key: string
  amount: bigint
}

/**
 * Divides an integer `total` between parts in proportion to their weights,
 * so that the parts ALWAYS sum to exactly `total` (largest-remainder method):
 *
 *  1. Everyone gets floor(total × weight / Σweights).
 *  2. The few minor units left over go, one each, to the parts with the largest
 *     remainders; ties are broken by key so the result is deterministic and
 *     never depends on the order the UI listed people in.
 *
 * Equal split = all weights 1 → 100.00 / 3 = 33.34 + 33.33 + 33.33.
 * Results are returned in input order.
 */
export function allocate(total: bigint, parts: Weighted[]): Allocation[] {
  if (total < 0n) throw new MoneyError('The amount cannot be negative.')
  if (parts.length === 0) throw new MoneyError('Choose at least one person.')
  if (new Set(parts.map((p) => p.key)).size !== parts.length) {
    throw new MoneyError('Each person can only appear once in a split.')
  }
  if (parts.some((p) => p.weight < 0n)) throw new MoneyError('Shares cannot be negative.')
  const weightSum = parts.reduce((sum, p) => sum + p.weight, 0n)
  if (weightSum === 0n) throw new MoneyError('At least one share must be greater than 0.')

  const rows = parts.map((p, index) => {
    const product = total * p.weight
    return { key: p.key, index, amount: product / weightSum, remainder: product % weightSum }
  })

  let leftover = total - rows.reduce((sum, r) => sum + r.amount, 0n)
  const order = [...rows].sort((a, b) => {
    if (a.remainder !== b.remainder) return a.remainder > b.remainder ? -1 : 1
    return a.key < b.key ? -1 : a.key > b.key ? 1 : 0
  })
  for (const row of order) {
    if (leftover === 0n) break
    row.amount += 1n
    leftover -= 1n
  }

  return rows.map(({ key, amount }) => ({ key, amount }))
}
