import { CalendarDays, Pencil, Trash2, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Amount } from '@/components/ui/Amount'
import { Avatar } from '@/components/ui/Avatar'
import { BigAmount } from '@/components/ui/BigAmount'
import { Button } from '@/components/ui/Button'
import { buttonClasses } from '@/components/ui/button-classes'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { CATEGORY_META, UNCATEGORISED } from '@/features/expenses/categories'
import { describeChanges } from '@/features/expenses/history'
import { useDeleteExpense, useExpense, useExpenseHistory } from '@/features/expenses/hooks'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { cn } from '@/lib/cn'
import { getErrorMessage, shouldShowError } from '@/lib/errors'
import { formatDate, formatDateTime } from '@/lib/format'
import { formatRate } from '@/lib/money'
import type { Expense, TripDetails } from '@/types/domain'

function rateNote(expense: Expense): string {
  const rate = `1 ${expense.currency} = ${formatRate(expense.exchangeRate)} ${expense.baseCurrency}`
  if (expense.rateSource === 'manual') return `${rate} · entered manually`
  return expense.rateDate ? `${rate} · rate for ${formatDate(expense.rateDate)}` : rate
}

function HistoryList({ expenseId, nameOf }: { expenseId: string; nameOf: (id: string | null) => string }) {
  const { data, error } = useExpenseHistory(expenseId)
  if (shouldShowError(error, !!data)) return <p className="text-sm text-negative">{getErrorMessage(error)}</p>
  if (!data) return <Skeleton className="h-24 rounded-card" />
  return (
    <ol className="flex flex-col gap-4">
      {data.map((entry) => {
        const who = nameOf(entry.changedBy)
        const title =
          entry.action === 'create' ? `Added by ${who}` : entry.action === 'delete' ? `Deleted by ${who}` : `Edited by ${who}`
        const changes =
          entry.action === 'update' && entry.oldValues && entry.newValues
            ? describeChanges(entry.oldValues, entry.newValues, (id) => nameOf(id))
            : []
        return (
          <li key={entry.id} className="flex gap-3">
            <span
              aria-hidden
              className={cn(
                'mt-1.5 size-2.5 shrink-0 rounded-full',
                entry.action === 'delete' ? 'bg-negative' : entry.action === 'create' ? 'bg-lime' : 'bg-violet',
              )}
            />
            <div className="min-w-0">
              <p className="font-semibold">{title}</p>
              <p className="text-xs text-muted">{formatDateTime(entry.createdAt)}</p>
              {changes.length > 0 && (
                <ul className="mt-1 text-sm text-muted">
                  {changes.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Details({ data, expenseId }: { data: TripDetails; expenseId: string }) {
  const navigate = useNavigate()
  const { data: expense, error, refetch } = useExpense(data.trip.id, expenseId)
  const remove = useDeleteExpense(data.trip.id, expenseId)
  const [confirming, setConfirming] = useState(false)

  if (shouldShowError(error, !!expense)) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (!expense) return <Skeleton className="h-96 rounded-card" />

  const names = new Map(data.members.map((m) => [m.userId, m.displayName]))
  const nameOf = (id: string | null) => (id && names.get(id)) || 'Someone who left the trip'
  const meta = expense.category ? CATEGORY_META[expense.category] : UNCATEGORISED
  const Icon = meta.icon
  const foreign = expense.currency !== expense.baseCurrency
  const editable = data.trip.status === 'active' && !expense.deletedAt
  const base = `/trips/${data.trip.id}`

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(expense.version)
      navigate(`${base}/expenses`, { replace: true })
    } catch {
      // shown in the dialog
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {expense.deletedAt && (
        <p className="rounded-2xl bg-negative-soft p-3 text-sm text-negative">
          <span className="font-semibold">This expense was deleted.</span> It no longer counts towards balances.
        </p>
      )}

      <section className="relative overflow-hidden rounded-card bg-ink p-6 text-ink-fg shadow-float">
        <div aria-hidden className="absolute -top-16 -right-12 size-44 rounded-full bg-violet/30 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className={cn('grid size-11 place-items-center rounded-full text-on-fill', meta.fill)}>
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-xl font-extrabold">{expense.comment ?? meta.label}</h2>
              {expense.comment && <p className="text-sm text-ink-muted">{meta.label}</p>}
            </div>
          </div>
          <BigAmount minor={expense.amountMinor} currency={expense.currency} className="mt-5 text-5xl" />
          {foreign && (
            <div className="mt-2 text-sm text-ink-muted">
              <p>
                = <Amount minor={expense.baseAmountMinor} currency={expense.baseCurrency} className="font-semibold text-ink-fg" />
              </p>
              <p>{rateNote(expense)}</p>
            </div>
          )}
          <ul className="mt-5 flex flex-col gap-1.5 text-sm text-ink-muted">
            <li className="flex items-center gap-2">
              <UserRound className="size-4" aria-hidden />
              Paid by <span className="font-semibold text-ink-fg">{nameOf(expense.paidBy)}</span>
            </li>
            <li className="flex items-center gap-2">
              <CalendarDays className="size-4" aria-hidden />
              {formatDate(expense.expenseDate)}
            </li>
          </ul>
        </div>
      </section>

      {editable && (
        <div className="flex gap-2">
          <Link to={`${base}/expenses/${expense.id}/edit`} className={buttonClasses('primary', 'md', 'flex-1')}>
            <Pencil className="size-4" aria-hidden />
            Edit
          </Link>
          <Button variant="secondary" className="flex-1" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden />
            Delete
          </Button>
        </div>
      )}

      <section>
        <SectionHeader title={expense.splitMethod === 'equal' ? 'Split equally' : 'Split by custom amounts'} />
        <Card className="py-2">
          <ul>
            {expense.splits
              .filter((s) => s.shareMinor > 0n)
              .map((s) => (
                <li key={s.userId} className="flex items-center gap-3 py-2.5">
                  <Avatar id={s.userId} name={nameOf(s.userId)} />
                  <span className="min-w-0 flex-1 truncate font-medium">{nameOf(s.userId)}</span>
                  <span className="text-right">
                    <Amount minor={s.shareMinor} currency={expense.currency} className="font-semibold" />
                    {foreign && (
                      <span className="block text-xs text-muted">
                        <Amount minor={s.baseShareMinor} currency={expense.baseCurrency} />
                      </span>
                    )}
                  </span>
                </li>
              ))}
          </ul>
        </Card>
      </section>

      <section>
        <SectionHeader title="History" />
        <Card>
          <HistoryList expenseId={expense.id} nameOf={nameOf} />
        </Card>
      </section>

      <ConfirmDialog
        open={confirming}
        title="Delete this expense?"
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={remove.isPending}
        error={remove.error ? getErrorMessage(remove.error) : null}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          setConfirming(false)
          remove.reset()
        }}
      >
        It will be removed from balances for everyone. It stays visible in the history.
      </ConfirmDialog>
    </div>
  )
}

export function ExpenseDetailsPage() {
  const { expenseId = '' } = useParams()
  const { data } = useTripFromRoute()
  if (!data) return <Skeleton className="h-96 rounded-card" />
  return <Details data={data} expenseId={expenseId} />
}
