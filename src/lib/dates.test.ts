import { describe, expect, it } from 'vitest'
import { getTripTiming, todayIso } from './dates'

describe('getTripTiming', () => {
  it('classifies relative to today (inclusive range)', () => {
    expect(getTripTiming('2026-12-01', '2026-12-10', '2026-11-30')).toBe('upcoming')
    expect(getTripTiming('2026-12-01', '2026-12-10', '2026-12-01')).toBe('ongoing')
    expect(getTripTiming('2026-12-01', '2026-12-10', '2026-12-10')).toBe('ongoing')
    expect(getTripTiming('2026-12-01', '2026-12-10', '2026-12-11')).toBe('past')
  })
})

describe('todayIso', () => {
  it('uses the local calendar date with zero padding', () => {
    expect(todayIso(new Date(2027, 0, 5, 23, 30))).toBe('2027-01-05')
  })
})
