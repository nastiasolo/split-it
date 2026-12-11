import { describe, expect, it } from 'vitest'
import { formatDate, formatDateRange, formatMoney, formatMoneyParts, minorToDecimalString } from './format'

// Intl uses special spaces (non-breaking U+00A0, thin U+2009, narrow U+202F);
// normalise them to plain spaces for readable assertions.
const plain = (s: string) => s.replace(/[\u00a0\u2009\u202f]/g, ' ')

describe('minorToDecimalString', () => {
  it.each([
    [150000n, 2, '1500.00'],
    [5n, 2, '0.05'],
    [-5n, 2, '-0.05'],
    [0n, 2, '0.00'],
    [300n, 0, '300'],
    [1234n, 3, '1.234'],
    // Larger than Number.MAX_SAFE_INTEGER: must not lose precision.
    [9007199254740993n, 2, '90071992547409.93'],
  ])('%s minor with %i decimals → %s', (minor, units, expected) => {
    expect(minorToDecimalString(minor, units)).toBe(expected)
  })

  it('rejects unsupported minor units', () => {
    expect(() => minorToDecimalString(1n, -1)).toThrow(RangeError)
    expect(() => minorToDecimalString(1n, 1.5)).toThrow(RangeError)
  })
})

describe('formatMoney', () => {
  it('formats with currency code and grouping', () => {
    expect(plain(formatMoney(150000n, 'DKK', 2))).toBe('DKK 1,500.00')
    expect(plain(formatMoney(1500000n, 'THB', 2))).toBe('THB 15,000.00')
  })

  it('respects zero-decimal currencies', () => {
    expect(plain(formatMoney(3000n, 'JPY', 0))).toBe('JPY 3,000')
  })

  it('shows signs for balances', () => {
    expect(plain(formatMoney(70000n, 'DKK', 2, { signDisplay: 'exceptZero' }))).toBe('+DKK 700.00')
    expect(plain(formatMoney(-90000n, 'DKK', 2, { signDisplay: 'exceptZero' }))).toBe('-DKK 900.00')
    expect(plain(formatMoney(0n, 'DKK', 2, { signDisplay: 'exceptZero' }))).toBe('DKK 0.00')
  })

  it('keeps precision for very large amounts', () => {
    expect(plain(formatMoney(9007199254740993n, 'EUR', 2))).toBe('EUR 90,071,992,547,409.93')
  })
})

describe('formatDate', () => {
  it('formats in British style', () => {
    expect(formatDate('2027-03-12')).toBe('12 Mar 2027')
  })

  it('keeps the calendar date regardless of time zone', () => {
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027')
  })

  it('rejects malformed dates', () => {
    expect(() => formatDate('12/03/2027')).toThrow(RangeError)
    expect(() => formatDate('2027-13-45')).toThrow(RangeError)
  })

  it('formats ranges compactly', () => {
    expect(formatDateRange('2027-03-12', '2027-03-19')).toBe('12–19 Mar 2027')
    expect(plain(formatDateRange('2027-03-28', '2027-04-02'))).toBe('28 Mar – 2 Apr 2027')
  })
})

describe('formatMoneyParts', () => {
  it('splits into currency, grouped integer and fraction', () => {
    expect(formatMoneyParts(700814n, 'DKK', 2)).toEqual({ sign: '', currency: 'DKK', integer: '7,008', fraction: '14' })
  })
  it('handles signs and zero-decimal currencies', () => {
    expect(formatMoneyParts(-5n, 'EUR', 2)).toMatchObject({ sign: '-', integer: '0', fraction: '05' })
    expect(formatMoneyParts(300n, 'JPY', 0, { signDisplay: 'exceptZero' })).toMatchObject({ sign: '+', integer: '300', fraction: '' })
    expect(formatMoneyParts(0n, 'EUR', 2, { signDisplay: 'exceptZero' }).sign).toBe('')
  })
})
