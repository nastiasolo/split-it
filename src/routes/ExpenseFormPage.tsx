import { Archive } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { buttonClasses } from '@/components/ui/button-classes'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSignedInUser } from '@/features/auth/useAuth'
import { ExpenseForm } from '@/features/expenses/ExpenseForm'
import { expenseToValues, newExpenseValues } from '@/features/expenses/form'
import { useCreateExpense, useExpense, useUpdateExpense } from '@/features/expenses/hooks'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { todayIso } from '@/lib/dates'
import type { TripDetails } from '@/types/domain'
import { shouldShowError } from '@/lib/errors'

function ReadOnlyNotice({ tripId }: { tripId: string }) {
  return (
    <Card>
      <EmptyState
        icon={Archive}
        title="This trip is archived"
        description="Archived trips are read-only. The owner can restore it in the trip settings."
        action={
          <Link to={`/trips/${tripId}/expenses`} className={buttonClasses('secondary')}>
            Back to expenses
          </Link>
        }
      />
    </Card>
  )
}

function NewExpense({ data }: { data: TripDetails }) {
  const user = useSignedInUser()
  const navigate = useNavigate()
  const create = useCreateExpense(data.trip.id)
  return (
    <>
      <h2 className="mb-4 text-xl font-extrabold">Add expense</h2>
      <ExpenseForm
        members={data.members}
        baseCurrency={data.trip.baseCurrency}
        initialValues={newExpenseValues(data.members, user.id, data.trip.baseCurrency, todayIso())}
        submitLabel="Add expense"
        error={create.error}
        onSubmit={async (input) => {
          await create.mutateAsync(input)
          navigate(`/trips/${data.trip.id}/expenses`, { replace: true })
        }}
      />
    </>
  )
}

function EditExpense({ data, expenseId }: { data: TripDetails; expenseId: string }) {
  const navigate = useNavigate()
  // Load the expense itself (fresh version number), not the list copy.
  const { data: expense, error, refetch } = useExpense(data.trip.id, expenseId)
  const update = useUpdateExpense(data.trip.id, expenseId)

  if (shouldShowError(error, !!expense)) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (!expense) return <Skeleton className="h-96 rounded-card" />
  if (expense.deletedAt) {
    return (
      <Card>
        <EmptyState icon={Archive} title="This expense was deleted" description="Deleted expenses can't be edited." />
      </Card>
    )
  }

  return (
    <>
      <h2 className="mb-4 text-xl font-extrabold">Edit expense</h2>
      <ExpenseForm
        // Re-mount with fresh values if someone else saved a newer version meanwhile.
        key={expense.version}
        members={data.members}
        baseCurrency={data.trip.baseCurrency}
        initialValues={expenseToValues(expense)}
        storedRate={
          expense.rateSource === 'auto'
            ? { currency: expense.currency, expenseDate: expense.expenseDate, rate: expense.exchangeRate, rateDate: expense.rateDate }
            : undefined
        }
        submitLabel="Save changes"
        error={update.error}
        onSubmit={async (input) => {
          await update.mutateAsync({ version: expense.version, input })
          navigate(`/trips/${data.trip.id}/expenses/${expenseId}`, { replace: true })
        }}
      />
    </>
  )
}

export function ExpenseFormPage() {
  const { expenseId } = useParams()
  const { data } = useTripFromRoute()

  if (!data) return <Skeleton className="h-96 rounded-card" />
  if (data.trip.status === 'archived') return <ReadOnlyNotice tripId={data.trip.id} />
  return expenseId ? <EditExpense data={data} expenseId={expenseId} /> : <NewExpense data={data} />
}
