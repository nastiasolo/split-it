/**
 * Client-side currency metadata (ISO 4217 minor units).
 * From Phase 4 the database `currencies` table is the source of truth for which
 * currencies are allowed; this list is used for display and form input.
 */
export interface CurrencyInfo {
  code: string
  name: string
  minorUnits: number
}

const LIST: CurrencyInfo[] = [
  { code: 'DKK', name: 'Danish Krone', minorUnits: 2 },
  { code: 'EUR', name: 'Euro', minorUnits: 2 },
  { code: 'USD', name: 'US Dollar', minorUnits: 2 },
  { code: 'GBP', name: 'British Pound', minorUnits: 2 },
  { code: 'SEK', name: 'Swedish Krona', minorUnits: 2 },
  { code: 'NOK', name: 'Norwegian Krone', minorUnits: 2 },
  { code: 'CHF', name: 'Swiss Franc', minorUnits: 2 },
  { code: 'CZK', name: 'Czech Koruna', minorUnits: 2 },
  { code: 'PLN', name: 'Polish Zloty', minorUnits: 2 },
  { code: 'HUF', name: 'Hungarian Forint', minorUnits: 2 },
  { code: 'THB', name: 'Thai Baht', minorUnits: 2 },
  { code: 'JPY', name: 'Japanese Yen', minorUnits: 0 },
  { code: 'KRW', name: 'South Korean Won', minorUnits: 0 },
  { code: 'ISK', name: 'Icelandic Króna', minorUnits: 0 },
  { code: 'IDR', name: 'Indonesian Rupiah', minorUnits: 2 },
  { code: 'VND', name: 'Vietnamese Dong', minorUnits: 0 },
  { code: 'AUD', name: 'Australian Dollar', minorUnits: 2 },
  { code: 'CAD', name: 'Canadian Dollar', minorUnits: 2 },
  { code: 'TRY', name: 'Turkish Lira', minorUnits: 2 },
  { code: 'MAD', name: 'Moroccan Dirham', minorUnits: 2 },
  { code: 'AED', name: 'UAE Dirham', minorUnits: 2 },
  { code: 'KWD', name: 'Kuwaiti Dinar', minorUnits: 3 },
]

export const CURRENCIES: ReadonlyMap<string, CurrencyInfo> = new Map(LIST.map((c) => [c.code, c]))

export function getCurrency(code: string): CurrencyInfo {
  const info = CURRENCIES.get(code)
  if (!info) throw new RangeError(`Unsupported currency: ${code}`)
  return info
}

export function getMinorUnits(code: string): number {
  return getCurrency(code).minorUnits
}
