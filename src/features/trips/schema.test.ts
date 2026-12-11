import { describe, expect, it } from 'vitest'
import { toTripInput, tripFormSchema } from './schema'

const valid = { name: ' Lisbon ', destination: '', startDate: '2027-03-01', endDate: '2027-03-05', baseCurrency: 'EUR' }

describe('tripFormSchema', () => {
  it('accepts a valid trip, trimming the name and turning an empty destination into null', () => {
    const parsed = tripFormSchema.parse(valid)
    expect(toTripInput(parsed)).toEqual({ ...valid, name: 'Lisbon', destination: null })
  })

  it('accepts a one-day trip', () => {
    expect(tripFormSchema.safeParse({ ...valid, endDate: valid.startDate }).success).toBe(true)
  })

  it('rejects an end date before the start date, on the end date field', () => {
    const result = tripFormSchema.safeParse({ ...valid, endDate: '2027-02-28' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['endDate'])
  })

  it.each([
    ['blank name', { name: '   ' }],
    ['long name', { name: 'x'.repeat(81) }],
    ['long destination', { destination: 'x'.repeat(81) }],
    ['missing date', { startDate: '' }],
    ['unsupported currency', { baseCurrency: 'XXX' }],
  ])('rejects a %s', (_label, patch) => {
    expect(tripFormSchema.safeParse({ ...valid, ...patch }).success).toBe(false)
  })
})
