import { MoneyError, type ParseResult } from './errors'

/**
 * Exchange rates are decimal strings with up to 10 decimal places, matching the
 * database column NUMERIC(20,10). Internally a rate is an integer scaled by 10^10,
 * so all conversion maths is exact integer maths.
 */
export const RATE_DECIMALS = 10
const RATE_SCALE = 10n ** BigInt(RATE_DECIMALS)
const MAX_RATE_INTEGER_DIGITS = 10

export interface Rate {
  /** Canonical form with exactly 10 decimals, e.g. "0.1950000000" — what gets stored. */
  normalized: string
  /** rate × 10^10 as an integer. */
  scaled: bigint
}

/** Parses a typed or API-provided rate. Must be > 0. Accepts "." or "," as decimal separator. */
export function parseRate(input: string): ParseResult<Rate> {
  const text = input.trim()
  const match = /^(\d+)(?:[.,](\d+))?$/.exec(text)
  if (!match) return { ok: false, error: 'Enter a valid exchange rate, e.g. 0.1950' }

  const whole = (match[1] ?? '0').replace(/^0+(?=\d)/, '')
  const fraction = match[2] ?? ''
  if (fraction.length > RATE_DECIMALS) {
    return { ok: false, error: `Use at most ${RATE_DECIMALS} decimal places for the rate.` }
  }
  if (whole.length > MAX_RATE_INTEGER_DIGITS) return { ok: false, error: 'This exchange rate is too large.' }

  const padded = fraction.padEnd(RATE_DECIMALS, '0')
  const scaled = BigInt(whole) * RATE_SCALE + BigInt(padded)
  if (scaled === 0n) return { ok: false, error: 'The exchange rate must be greater than 0.' }

  return { ok: true, value: { normalized: `${whole}.${padded}`, scaled } }
}

/** Like parseRate, but throws — for values that were already validated. */
export function requireRate(input: string): Rate {
  const result = parseRate(input)
  if (!result.ok) throw new MoneyError(result.error)
  return result.value
}

/**
 * Integer division rounding half away from zero — the same rule as PostgreSQL's
 * round(numeric), so the browser and the database always agree.
 */
export function divRoundHalfAwayFromZero(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError('Denominator must be positive')
  const negative = numerator < 0n
  const abs = negative ? -numerator : numerator
  const quotient = abs / denominator
  const remainder = abs % denominator
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient
  return negative ? -rounded : rounded
}

/**
 * Converts an amount to the base currency:
 *   base_minor = round( amount_minor × rate × 10^(baseUnits − fromUnits) )
 * e.g. 15,000.00 THB (1500000) at 0.1950 → 2,925.00 DKK (292500).
 */
export function convertMinor(amountMinor: bigint, fromUnits: number, toUnits: number, rate: Rate): bigint {
  const numerator = amountMinor * rate.scaled * 10n ** BigInt(toUnits)
  const denominator = RATE_SCALE * 10n ** BigInt(fromUnits)
  return divRoundHalfAwayFromZero(numerator, denominator)
}

/**
 * Turns a decimal number literal from an API (e.g. "0.20328", "1.6948e-5", "1.0") into a
 * Rate, rounding half up to 10 decimals with integer maths — the value never passes
 * through a floating-point number. Returns null if it isn't a positive number or rounds to 0.
 */
export function rateFromDecimalLiteral(literal: string): Rate | null {
  const match = /^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(literal.trim())
  if (!match) return null
  const digits = `${match[1] ?? ''}${match[2] ?? ''}`
  // value = digits × 10^(exponent − number of fraction digits)
  const shift = Number(match[3] ?? '0') - (match[2]?.length ?? 0) + RATE_DECIMALS
  if (!Number.isSafeInteger(shift) || shift > 40 || shift < -60) return null
  const mantissa = BigInt(digits)
  const scaled = shift >= 0 ? mantissa * 10n ** BigInt(shift) : divRoundHalfAwayFromZero(mantissa, 10n ** BigInt(-shift))
  if (scaled === 0n || scaled >= 10n ** BigInt(MAX_RATE_INTEGER_DIGITS + RATE_DECIMALS)) return null
  const text = scaled.toString().padStart(RATE_DECIMALS + 1, '0')
  return { normalized: `${text.slice(0, -RATE_DECIMALS)}.${text.slice(-RATE_DECIMALS)}`, scaled }
}

/** A rate for display: trailing zeros trimmed, at least 2 decimals ("0.1950000000" → "0.195"). */
export function formatRate(normalized: string): string {
  const [whole = '0', fraction = ''] = normalized.split('.')
  const trimmed = fraction.replace(/0+$/, '')
  return `${whole}.${trimmed.padEnd(2, '0')}`
}
