import { compareBigint } from '@/lib/bigint'
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '@/types/domain'

export const SORT_OPTIONS = {
  newest: 'Newest first',
  oldest: 'Oldest first',
  highest: 'Highest amount',
  lowest: 'Lowest amount',
} as const
export type ExpenseSort = keyof typeof SORT_OPTIONS

export interface ExpenseFilters {
  /** A category, 'none' for uncategorised, or null for all. */
  category: ExpenseCategory | 'none' | null
  /** Only expenses this user paid for or shares in. */
  participant: string | null
  sort: ExpenseSort
}

/** Reads filters from URL search params, ignoring anything invalid. */
export function parseExpenseFilters(params: URLSearchParams): ExpenseFilters {
  const category = params.get('category')
  const sort = params.get('sort')
  return {
    category:
      category === 'none' || (EXPENSE_CATEGORIES as readonly string[]).includes(category ?? '')
        ? (category as ExpenseCategory | 'none')
        : null,
    participant: params.get('person') || null,
    // Object.hasOwn, not `in`: `'__proto__' in SORT_OPTIONS` is true (inherited property).
    sort: sort && Object.hasOwn(SORT_OPTIONS, sort) ? (sort as ExpenseSort) : 'newest',
  }
}

export function filterAndSortExpenses(expenses: Expense[], filters: ExpenseFilters): Expense[] {
  const result = expenses.filter((e) => {
    if (filters.category === 'none' && e.category !== null) return false
    if (filters.category && filters.category !== 'none' && e.category !== filters.category) return false
    if (
      filters.participant &&
      e.paidBy !== filters.participant &&
      !e.splits.some((s) => s.userId === filters.participant)
    ) {
      return false
    }
    return true
  })

  const byDate = (a: Expense, b: Expense) =>
    a.expenseDate.localeCompare(b.expenseDate) || a.createdAt.localeCompare(b.createdAt)

  switch (filters.sort) {
    case 'newest':
      return result.sort((a, b) => byDate(b, a))
    case 'oldest':
      return result.sort(byDate)
    case 'highest':
      // Compare in base currency so THB and EUR expenses are comparable.
      return result.sort((a, b) => compareBigint(b.baseAmountMinor, a.baseAmountMinor) || byDate(b, a))
    case 'lowest':
      return result.sort((a, b) => compareBigint(a.baseAmountMinor, b.baseAmountMinor) || byDate(b, a))
  }
}

/** Groups an already-sorted list by date, keeping order. */
export function groupByDate(expenses: Expense[]): Array<{ date: string; expenses: Expense[] }> {
  const groups: Array<{ date: string; expenses: Expense[] }> = []
  for (const e of expenses) {
    const last = groups.at(-1)
    if (last && last.date === e.expenseDate) last.expenses.push(e)
    else groups.push({ date: e.expenseDate, expenses: [e] })
  }
  return groups
}
