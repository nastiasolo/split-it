import { describe, expect, it } from 'vitest'
import { MOCK_EXPENSES } from '@/test/fixtures'
import { filterAndSortExpenses, groupByDate, parseExpenseFilters, type ExpenseFilters } from './filter'

const thailand = MOCK_EXPENSES.filter((e) => e.tripId === 't-thailand')
const ids = (filters: Partial<ExpenseFilters>) =>
  filterAndSortExpenses([...thailand], { category: null, participant: null, sort: 'newest', ...filters }).map((e) => e.id)

describe('filterAndSortExpenses', () => {
  it('sorts newest first by default', () => {
    expect(ids({})[0]).toBe('e-massage')
    expect(ids({}).at(-1)).toBe('e-taxi')
  })

  it('sorts by converted amount, not original amount', () => {
    // Hotel is 15,000 THB (2,925 DKK); flights are only 300 EUR but 2,238 DKK.
    expect(ids({ sort: 'highest' }).slice(0, 2)).toEqual(['e-hotel', 'e-flights'])
    expect(ids({ sort: 'lowest' })[0]).toBe('e-snacks')
  })

  it('filters by category, including uncategorised', () => {
    expect(ids({ category: 'transport' }).sort()).toEqual(['e-flights', 'e-taxi'])
    expect(ids({ category: 'none' })).toEqual(['e-massage'])
  })

  it('filters by participant: payer or included in split', () => {
    // Jonas is not in the dinner, tour or massage splits.
    expect(ids({ participant: 'u-jonas' }).sort()).toEqual(['e-flights', 'e-hotel', 'e-snacks', 'e-taxi'])
  })

  it('does not mutate the input array', () => {
    const input = [...thailand]
    const before = input.map((e) => e.id)
    filterAndSortExpenses(input, { category: null, participant: null, sort: 'highest' })
    expect(input.map((e) => e.id)).toEqual(before)
  })
})

describe('parseExpenseFilters', () => {
  it('reads valid params and ignores invalid ones', () => {
    expect(parseExpenseFilters(new URLSearchParams('category=transport&sort=highest&person=u-anna'))).toEqual({
      category: 'transport',
      sort: 'highest',
      participant: 'u-anna',
    })
    expect(parseExpenseFilters(new URLSearchParams('category=hacking&sort=__proto__'))).toEqual({
      category: null,
      sort: 'newest',
      participant: null,
    })
  })
})

describe('groupByDate', () => {
  it('groups consecutive expenses of the same date', () => {
    const groups = groupByDate(filterAndSortExpenses([...thailand], { category: null, participant: null, sort: 'oldest' }))
    expect(groups.map((g) => [g.date, g.expenses.length])).toEqual([
      ['2026-11-20', 1],
      ['2026-11-21', 2],
      ['2026-11-24', 1],
      ['2026-11-27', 1],
      ['2026-12-02', 1],
      ['2026-12-06', 1],
    ])
  })
})
