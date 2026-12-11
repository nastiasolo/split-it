import type { ParseResult } from './errors'

/** Largest whole-unit amount accepted (12 digits) — far beyond any trip, well inside bigint/NUMERIC. */
const MAX_INTEGER_DIGITS = 12

/**
 * Parses a typed amount into integer minor units.
 *
 * Accepts digits with ONE optional decimal separator ("." or ","), no thousands
 * separators. "1,500" is therefore read as 1.500 and rejected for a 2-decimal
 * currency instead of being silently guessed as 1500 or 1.5.
 *
 * Zero is allowed here (custom shares may be 0); callers decide if it's valid.
 */
export function parseAmount(input: string, minorUnits: number): ParseResult<bigint> {
  const text = input.trim().replace(/\s/g, '')
  if (text === '') return { ok: false, error: 'Enter an amount.' }

  const match = /^(\d+)(?:[.,](\d+))?$/.exec(text)
  if (!match) return { ok: false, error: 'Enter a valid amount, e.g. 125.50' }

  const whole = match[1] ?? '0'
  const fraction = match[2] ?? ''

  if (fraction.length > minorUnits) {
    return {
      ok: false,
      error:
        minorUnits === 0
          ? 'This currency has no decimal places.'
          : `Use at most ${minorUnits} decimal places.`,
    }
  }
  if (whole.replace(/^0+/, '').length > MAX_INTEGER_DIGITS) {
    return { ok: false, error: 'This amount is too large.' }
  }

  const value = BigInt(whole) * 10n ** BigInt(minorUnits) + BigInt(fraction.padEnd(minorUnits, '0') || '0')
  return { ok: true, value }
}
