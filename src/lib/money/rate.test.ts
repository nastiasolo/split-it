import { describe, expect, it } from 'vitest'
import { convertMinor, divRoundHalfAwayFromZero, parseRate, requireRate } from './rate'

describe('parseRate', () => {
  it('normalizes to 10 decimals for storage', () => {
    expect(parseRate('0.195')).toEqual({ ok: true, value: { normalized: '0.1950000000', scaled: 1950000000n } })
    expect(parseRate('7,46')).toMatchObject({ ok: true, value: { normalized: '7.4600000000' } })
    expect(parseRate('0001.5')).toMatchObject({ ok: true, value: { normalized: '1.5000000000' } })
  })

  it.each([
    ['0', 'The exchange rate must be greater than 0.'],
    ['0.0000000000', 'The exchange rate must be greater than 0.'],
    ['-1', 'Enter a valid exchange rate, e.g. 0.1950'],
    ['', 'Enter a valid exchange rate, e.g. 0.1950'],
    ['1e-3', 'Enter a valid exchange rate, e.g. 0.1950'],
    ['0.12345678901', 'Use at most 10 decimal places for the rate.'],
    ['12345678901', 'This exchange rate is too large.'],
  ])('rejects %j', (input, error) => {
    expect(parseRate(input)).toEqual({ ok: false, error })
  })
})

describe('divRoundHalfAwayFromZero (matches PostgreSQL round)', () => {
  it.each([
    [5n, 10n, 1n],
    [4n, 10n, 0n],
    [15n, 10n, 2n],
    [25n, 10n, 3n], // half AWAY from zero, not banker's rounding (which would give 2)
    [-5n, 10n, -1n],
    [-4n, 10n, 0n],
  ])('%s / %s → %s', (n, d, expected) => {
    expect(divRoundHalfAwayFromZero(n, d)).toBe(expected)
  })

  it('rejects a non-positive denominator', () => {
    expect(() => divRoundHalfAwayFromZero(1n, 0n)).toThrow(RangeError)
  })
})

describe('conversion to base currency (requirement 6)', () => {
  it('uses only integer maths: no float error on classic problem values', () => {
    // 0.1 + 0.2 !== 0.3 in floating point; here 1,000.10 EUR at 0.3 must be exactly 300.03.
    expect(convertMinor(100010n, 2, 2, requireRate('0.3'))).toBe(30003n)
  })
})

describe('manual exchange rate (requirement 7)', () => {
  it('a user-typed rate with a comma converts exactly like the automatic one', () => {
    const auto = convertMinor(1500000n, 2, 2, requireRate('0.1950'))
    const manual = convertMinor(1500000n, 2, 2, requireRate('0,195'))
    expect(manual).toBe(auto)
  })

  it('a different manual rate gives a different stored amount', () => {
    // Bank charged 0.2: the user overrides the API rate.
    expect(convertMinor(1500000n, 2, 2, requireRate('0.2'))).toBe(300000n)
  })
})
