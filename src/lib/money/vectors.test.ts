import { describe, expect, it } from 'vitest'
import { allocate } from './allocate'
import { convertMinor, requireRate } from './rate'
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
