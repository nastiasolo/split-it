/**
 * Display formatting (en-GB). Pure functions — no React, easy to test.
 */
import { todayIso } from './dates'

const LOCALE = 'en-GB'

/*
 * Dates: a trip/expense date is a calendar date ("2027-03-12"), not a moment in time.
 * `new Date('2027-03-12')` means midnight UTC, which in e.g. New York is still the 11th.
 * Formatting with timeZone: 'UTC' keeps the calendar date exactly as stored.
 */
const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

function parseIsoDate(isoDate: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    throw new RangeError(`Invalid ISO date: ${isoDate}`)
  }
  const date = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid ISO date: ${isoDate}`)
  return date
}

/** A timestamp as the calendar date in the viewer's time zone, e.g. "12 Mar 2027". */
export function formatLocalDate(timestamp: string): string {
  return formatDate(todayIso(new Date(timestamp)))
}

/** A timestamp in the viewer's time zone, e.g. "12 Mar 2027, 14:05". */
export function formatDateTime(timestamp: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))
}

/** "2027-03-12" → "12 Mar 2027" */
export function formatDate(isoDate: string): string {
  return dateFormatter.format(parseIsoDate(isoDate))
}

/** ("2027-03-12", "2027-03-19") → "12–19 Mar 2027" */
export function formatDateRange(startIso: string, endIso: string): string {
  return dateFormatter.formatRange(parseIsoDate(startIso), parseIsoDate(endIso))
}

/*
 * Money: amounts are integers in minor units (bigint), e.g. 150000n DKK = 1,500.00 DKK.
 * We build the decimal string ourselves and hand Intl a *string*, so no value
 * ever passes through a floating-point number.
 */
function assertMinorUnits(minorUnits: number) {
  if (!Number.isInteger(minorUnits) || minorUnits < 0 || minorUnits > 4) {
    throw new RangeError(`Unsupported minor units: ${minorUnits}`)
  }
}

export function minorToDecimalString(minor: bigint, minorUnits: number): string {
  assertMinorUnits(minorUnits)
  const negative = minor < 0n
  const abs = negative ? -minor : minor
  const factor = 10n ** BigInt(minorUnits)
  const whole = abs / factor
  const fraction = abs % factor
  const fractionPart = minorUnits > 0 ? `.${fraction.toString().padStart(minorUnits, '0')}` : ''
  return `${negative ? '-' : ''}${whole}${fractionPart}`
}

export interface FormatMoneyOptions {
  /** 'always' shows "+" for positive values — used for balances. */
  signDisplay?: 'auto' | 'always' | 'exceptZero'
}

/** (150000n, 'DKK', 2) → "DKK 1,500.00" */
export function formatMoney(
  minor: bigint,
  currency: string,
  minorUnits: number,
  options: FormatMoneyOptions = {},
): string {
  const formatter = new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    // Currency codes rather than symbols: "kr" is ambiguous (DKK/SEK/NOK) in a multi-currency app.
    currencyDisplay: 'code',
    minimumFractionDigits: minorUnits,
    maximumFractionDigits: minorUnits,
    signDisplay: options.signDisplay ?? 'auto',
  })
  return formatter.format(minorToDecimalString(minor, minorUnits) as Intl.StringNumericLiteral)
}

export interface MoneyParts {
  sign: '' | '+' | '-'
  currency: string
  /** Grouped whole part, e.g. "7,008" */
  integer: string
  /** Fraction digits without the dot, e.g. "14"; empty for 0-decimal currencies */
  fraction: string
}

const integerFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })

/**
 * Splits an amount into parts so large figures can be styled
 * (e.g. small currency code and decimals next to a big whole number).
 */
export function formatMoneyParts(
  minor: bigint,
  currency: string,
  minorUnits: number,
  options: FormatMoneyOptions = {},
): MoneyParts {
  assertMinorUnits(minorUnits)
  const negative = minor < 0n
  const abs = negative ? -minor : minor
  const factor = 10n ** BigInt(minorUnits)
  const signDisplay = options.signDisplay ?? 'auto'
  const showPlus =
    (signDisplay === 'always' && !negative) || (signDisplay === 'exceptZero' && minor > 0n)
  return {
    sign: negative ? '-' : showPlus ? '+' : '',
    currency,
    // Intl formats bigint exactly (no float conversion).
    integer: integerFormatter.format(abs / factor),
    fraction: minorUnits > 0 ? (abs % factor).toString().padStart(minorUnits, '0') : '',
  }
}
