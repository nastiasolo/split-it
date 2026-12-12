import { z } from '@/lib/zod'
import { CURRENCIES } from '@/lib/currencies'
import type { TripInput } from './api'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date.')

/** Mirrors the database checks on public.trips (lengths, dates, supported currency). */
export const tripFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Give the trip a name.').max(80, 'Use at most 80 characters.'),
    destination: z.string().trim().max(80, 'Use at most 80 characters.'),
    startDate: isoDate,
    endDate: isoDate,
    baseCurrency: z.string().refine((code) => CURRENCIES.has(code), 'Choose a currency.'),
  })
  .refine((v) => v.endDate >= v.startDate, {
    path: ['endDate'],
    message: 'The end date must be on or after the start date.',
  })

export type TripFormValues = z.infer<typeof tripFormSchema>

export function toTripInput(values: TripFormValues): TripInput {
  return { ...values, destination: values.destination === '' ? null : values.destination }
}

/** Shown at the top of the currency list; the rest follow alphabetically. */
export const POPULAR_CURRENCIES = ['EUR', 'USD', 'GBP', 'DKK', 'SEK', 'NOK', 'CHF', 'PLN', 'CZK', 'JPY', 'THB'] as const
