import { describe, expect, it } from 'vitest'
import { parseAmount } from './amount'

describe('parseAmount', () => {
  it.each([
    ['1500', 2, 150000n],
    ['1500.5', 2, 150050n],
    ['1500,50', 2, 150050n],
    ['0.01', 2, 1n],
    ['  12.30 ', 2, 1230n],
    ['3000', 0, 3000n],
    ['1.234', 3, 1234n],
    ['0', 2, 0n],
    ['007', 2, 700n],
  ])('%j (%i decimals) → %s', (input, units, expected) => {
    expect(parseAmount(input, units)).toEqual({ ok: true, value: expected })
  })

  it.each([
    ['', 2, 'Enter an amount.'],
    ['abc', 2, 'Enter a valid amount, e.g. 125.50'],
    ['-5', 2, 'Enter a valid amount, e.g. 125.50'],
    ['1e5', 2, 'Enter a valid amount, e.g. 125.50'],
    ['1.2.3', 2, 'Enter a valid amount, e.g. 125.50'],
    ['1,500.00', 2, 'Enter a valid amount, e.g. 125.50'],
    ['12.345', 2, 'Use at most 2 decimal places.'],
    // Ambiguous "1,500" is read as 1.500 → rejected rather than guessed.
    ['1,500', 2, 'Use at most 2 decimal places.'],
    ['10.5', 0, 'This currency has no decimal places.'],
    ['1234567890123', 2, 'This amount is too large.'],
  ])('rejects %j', (input, units, error) => {
    expect(parseAmount(input, units)).toEqual({ ok: false, error })
  })
})
