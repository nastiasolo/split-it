import { CURRENCY_LIST } from './currencies.generated'

/**
 * Supported currencies (ISO 4217 minor units). Generated from the same source as the
 * database table `public.currencies`, which remains the authority on what is allowed.
 */
export interface CurrencyInfo {
  code: string
  name: string
  minorUnits: number
}

export const CURRENCIES: ReadonlyMap<string, CurrencyInfo> = new Map(
  CURRENCY_LIST.map((c) => [c.code, { code: c.code, name: c.name, minorUnits: c.minorUnits }]),
)

export function getCurrency(code: string): CurrencyInfo {
  const info = CURRENCIES.get(code)
  if (!info) throw new RangeError(`Unsupported currency: ${code}`)
  return info
}

export function getMinorUnits(code: string): number {
  return getCurrency(code).minorUnits
}
