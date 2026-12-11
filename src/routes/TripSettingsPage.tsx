import { Archive, ArchiveRestore, LogOut } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSignedInUser } from '@/features/auth/useAuth'
import { useTripMutations } from '@/features/trips/hooks'
import { toTripInput } from '@/features/trips/schema'
import { TripForm } from '@/features/trips/TripForm'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { getErrorMessage } from '@/lib/errors'

type Dialog = 'archive' | 'restore' | 'leave' | null

export function TripSettingsPage() {
  const user = useSignedInUser()
  const navigate = useNavigate()
  const { data } = useTripFromRoute()
  const mutations = useTripMutations(data?.trip.id ?? '')
  const [dialog, setDialog] = useState<Dialog>(null)

  if (!data) return <Skeleton className="h-96 rounded-card" />

  const { trip, members, hasExpenseHistory } = data
  const isOwner = members.some((m) => m.userId === user.id && m.role === 'owner')
  const archived = trip.status === 'archived'

  const closeDialog = () => {
    setDialog(null)
    mutations.setStatus.reset()
    mutations.leave.reset()
  }

  const changeStatus = async () => {
    try {
      await mutations.setStatus.mutateAsync(archived ? 'active' : 'archived')
      closeDialog()
    } catch {
      // shown in the dialog
    }
  }

  const leave = async () => {
    try {
      await mutations.leave.mutateAsync()
      navigate('/', { replace: true })
    } catch {
      // shown in the dialog
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <h2 className="mb-1 text-lg font-bold">Trip details</h2>
        <p className="mb-4 text-sm text-muted">
          {isOwner
            ? archived
              ? 'Restore the trip to edit its details.'
              : 'Only you, the owner, can change these.'
            : 'Only the trip owner can change these.'}
        </p>
        <TripForm
          key={trip.id}
          defaultValues={{
            name: trip.name,
            destination: trip.destination ?? '',
            startDate: trip.startDate,
            endDate: trip.endDate,
            baseCurrency: trip.baseCurrency,
          }}
          submitLabel="Save changes"
          requireChanges
          disabled={!isOwner || archived}
          currencyLocked={hasExpenseHistory}
          error={mutations.update.error}
          onSubmit={async (values) => {
            await mutations.update.mutateAsync(toTripInput(values))
          }}
        />
      </Card>

      {isOwner ? (
        <Card className="flex flex-col items-start gap-3">
          <h2 className="text-lg font-bold">{archived ? 'Restore trip' : 'Archive trip'}</h2>
          <p className="text-sm text-muted">
            {archived
              ? 'Restoring makes the trip editable again: people can add and change expenses.'
              : 'Archived trips become read-only for everyone. Balances and history stay visible, and you can restore the trip at any time.'}
          </p>
          <Button variant="secondary" onClick={() => setDialog(archived ? 'restore' : 'archive')}>
            {archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
            {archived ? 'Restore trip' : 'Archive trip'}
          </Button>
        </Card>
      ) : (
        <Card className="flex flex-col items-start gap-3">
          <h2 className="text-lg font-bold">Leave trip</h2>
          <p className="text-sm text-muted">
            You can leave while you're not part of any expense. After that, you'd need a new invitation to come back.
          </p>
          <Button variant="secondary" onClick={() => setDialog('leave')}>
            <LogOut className="size-4" aria-hidden />
            Leave trip
          </Button>
        </Card>
      )}

      <ConfirmDialog
        open={dialog === 'archive'}
        title={`Archive ${trip.name}?`}
        confirmLabel="Archive"
        loading={mutations.setStatus.isPending}
        error={mutations.setStatus.error ? getErrorMessage(mutations.setStatus.error) : null}
        onConfirm={() => void changeStatus()}
        onCancel={closeDialog}
      >
        Nobody will be able to add, edit or delete expenses until you restore it.
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === 'restore'}
        title={`Restore ${trip.name}?`}
        confirmLabel="Restore"
        loading={mutations.setStatus.isPending}
        error={mutations.setStatus.error ? getErrorMessage(mutations.setStatus.error) : null}
        onConfirm={() => void changeStatus()}
        onCancel={closeDialog}
      >
        Members will be able to add and change expenses again.
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === 'leave'}
        title={`Leave ${trip.name}?`}
        confirmLabel="Leave trip"
        confirmVariant="danger"
        loading={mutations.leave.isPending}
        error={mutations.leave.error ? getErrorMessage(mutations.leave.error) : null}
        onConfirm={() => void leave()}
        onCancel={closeDialog}
      >
        You'll lose access to this trip.
      </ConfirmDialog>
    </div>
  )
}
