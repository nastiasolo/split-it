import { describe, expect, it } from 'vitest'
import { parseBigint, sortMembers, toExpense, toMember, toTrip, type ExpenseRow } from './mappers'

const expenseRow: ExpenseRow = {
  id: 'e1',
  trip_id: 't1',
  paid_by: 'u2',
  amount_minor: '9007199254740993', // 2^53 + 1: would be corrupted as a JS number
  currency: 'THB',
  exchange_rate: '0.1950000000',
  rate_source: 'manual',
  rate_date: null,
  base_currency: 'DKK',
  base_amount_minor: '1756403854674494',
  split_method: 'equal',
  category: 'food_drinks',
  comment: null,
  expense_date: '2026-12-01',
  created_by: 'u2',
  created_at: '2026-12-01T10:00:00Z',
  version: 1,
  deleted_at: null,
  expense_splits: [
    { user_id: 'u2', share_minor: '4503599627370496', base_share_minor: '878201927337247' },
    { user_id: 'u1', share_minor: '4503599627370497', base_share_minor: '878201927337247' },
  ],
}

describe('trip mappers', () => {
  it('parses money columns as exact bigints, beyond Number.MAX_SAFE_INTEGER', () => {
    const e = toExpense(expenseRow)
    expect(e.amountMinor).toBe(9007199254740993n)
    expect(e.exchangeRate).toBe('0.1950000000') // rates stay decimal strings
    expect(e.splits.map((s) => s.userId)).toEqual(['u1', 'u2']) // stable order
    expect(e.splits[0]?.shareMinor).toBe(4503599627370497n)
  })

  it.each(['1.5', '1e3', '', ' 12', '0x10'])('rejects malformed integer %j instead of guessing', (value) => {
    expect(() => parseBigint(value, 'amount')).toThrow(/Invalid integer/)
  })

  it('rejects unknown enum values from the database', () => {
    expect(() => toExpense({ ...expenseRow, split_method: 'percent' })).toThrow(/split method/)
    expect(() =>
      toTrip({
        id: 't', name: 'T', destination: null, start_date: '2026-01-01', end_date: '2026-01-02',
        base_currency: 'EUR', status: 'deleted', created_by: 'u', created_at: '2026-01-01T00:00:00Z',
      }),
    ).toThrow(/trip status/)
  })

  it('lists the owner first, then members by join date', () => {
    const members = sortMembers(
      [
        { user_id: 'b', role: 'member', joined_at: '2026-01-03T00:00:00Z', profiles: { display_name: 'B' } },
        { user_id: 'c', role: 'member', joined_at: '2026-01-02T00:00:00Z', profiles: { display_name: 'C' } },
        { user_id: 'a', role: 'owner', joined_at: '2026-01-04T00:00:00Z', profiles: null },
      ].map(toMember),
    )
    expect(members.map((m) => m.userId)).toEqual(['a', 'c', 'b'])
    expect(members[0]?.displayName).toBe('Unknown traveller')
  })
})
