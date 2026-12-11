import { ReceiptText, SearchX } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Amount } from '@/components/ui/Amount'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { EmptyState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCurrentUser } from '@/features/auth/useCurrentUser'
import { CATEGORY_META, UNCATEGORISED } from '@/features/expenses/categories'
import { ExpenseRow } from '@/features/expenses/ExpenseRow'
import {
  filterAndSortExpenses,
  groupByDate,
  parseExpenseFilters,
  SORT_OPTIONS,
  type ExpenseSort,
} from '@/features/expenses/filter'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { formatDate } from '@/lib/format'
import { EXPENSE_CATEGORIES } from '@/types/domain'

export function ExpensesPage() {
  const user = useCurrentUser()
  const { data } = useTripFromRoute()
  // Filters live in the URL: they survive reloads and work with the back button.
  const [params, setParams] = useSearchParams()
  const filters = parseExpenseFilters(params)

  const setParam = (key: string, value: string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  if (!data) return <Skeleton className="h-96 rounded-card" />

  const { trip, members, expenses } = data
  const visible = filterAndSortExpenses(expenses, filters)
  const visibleTotal = visible.reduce((sum, e) => sum + e.baseAmountMinor, 0n)
  const byDate = filters.sort === 'newest' || filters.sort === 'oldest'
  const isFiltered = filters.category !== null || filters.participant !== null

  if (expenses.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={ReceiptText}
          title="No expenses yet"
          description={trip.status === 'archived' ? 'This trip has no expenses.' : 'Tap + to add the first one.'}
        />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Expenses</h2>
          <p className="text-sm text-muted">
            {visible.length} of {expenses.length} · <Amount minor={visibleTotal} currency={trip.baseCurrency} />
          </p>
        </div>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Filter by category">
        <Chip selected={filters.category === null} onClick={() => setParam('category', null)}>
          All
        </Chip>
        {EXPENSE_CATEGORIES.map((c) => {
          const Icon = CATEGORY_META[c].icon
          return (
            <Chip key={c} selected={filters.category === c} onClick={() => setParam('category', c)}>
              <Icon className="size-4" aria-hidden />
              {CATEGORY_META[c].label}
            </Chip>
          )
        })}
        <Chip selected={filters.category === 'none'} onClick={() => setParam('category', 'none')}>
          {UNCATEGORISED.label}
        </Chip>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Select
          aria-label="Filter by person"
          value={filters.participant ?? ''}
          onChange={(e) => setParam('person', e.target.value || null)}
        >
          <option value="">Everyone</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.userId === user.id ? `${m.displayName} (you)` : m.displayName}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Sort expenses"
          value={filters.sort}
          onChange={(e) => setParam('sort', e.target.value === 'newest' ? null : (e.target.value as ExpenseSort))}
        >
          {Object.entries(SORT_OPTIONS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={SearchX}
            title="No matching expenses"
            description="Try a different category or person."
            action={
              isFiltered && (
                <button type="button" className="text-sm font-semibold underline" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </button>
              )
            }
          />
        </Card>
      ) : byDate ? (
        groupByDate(visible).map((group) => (
          <section key={group.date}>
            <h3 className="mb-1 px-1 font-sans text-sm font-semibold text-muted">{formatDate(group.date)}</h3>
            <Card className="py-2">
              {group.expenses.map((e) => (
                <ExpenseRow key={e.id} expense={e} members={members} currentUserId={user.id} />
              ))}
            </Card>
          </section>
        ))
      ) : (
        <Card className="py-2">
          {visible.map((e) => (
            <ExpenseRow key={e.id} expense={e} members={members} currentUserId={user.id} showDate />
          ))}
        </Card>
      )}
    </div>
  )
}
