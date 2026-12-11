import { Link } from 'react-router'
import { Amount } from '@/components/ui/Amount'
import { cn } from '@/lib/cn'
import { formatDate } from '@/lib/format'
import type { Expense, TripMember } from '@/types/domain'
import { categoryMeta } from './categories'

interface ExpenseRowProps {
  expense: Expense
  members: TripMember[]
  currentUserId: string
  /** Show the date in the subtitle (when the list isn't grouped by date). */
  showDate?: boolean
}

function firstName(members: TripMember[], userId: string, currentUserId: string): string {
  if (userId === currentUserId) return 'You'
  return members.find((m) => m.userId === userId)?.displayName.split(' ')[0] ?? 'Former member'
}

export function ExpenseRow({ expense, members, currentUserId, showDate = false }: ExpenseRowProps) {
  const meta = categoryMeta(expense.category)
  const Icon = meta.icon
  const title = expense.comment ?? meta.label
  const payer = firstName(members, expense.paidBy, currentUserId)
  const everyone = expense.splits.length === members.length
  const splitText = everyone
    ? 'split with everyone'
    : `split ${expense.splits.length} ${expense.splits.length === 1 ? 'way' : 'ways'}`
  const isForeign = expense.currency !== expense.baseCurrency

  return (
    <Link
      to={`/trips/${expense.tripId}/expenses/${expense.id}`}
      className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-surface-2"
    >
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-full text-on-fill', meta.fill)}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted">
          {showDate && `${formatDate(expense.expenseDate)} · `}
          {payer} paid · {splitText}
          {expense.splitMethod === 'custom' && ' (custom)'}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <Amount minor={expense.baseAmountMinor} currency={expense.baseCurrency} className="block font-semibold" />
        {isForeign && (
          <Amount minor={expense.amountMinor} currency={expense.currency} className="block text-xs text-muted" />
        )}
      </span>
    </Link>
  )
}
