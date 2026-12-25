import { Archive, Lock, SearchX, Trash2, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { buttonClasses } from '@/components/ui/button-classes'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSignedInUser } from '@/features/auth/useAuth'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { useCreateIdea, useDeleteIdea, useIdeas, useUpdateIdea } from '@/features/wishlist/hooks'
import { IdeaForm } from '@/features/wishlist/IdeaForm'
import { canManageIdea } from '@/features/wishlist/ideas'
import { EMPTY_IDEA, ideaToValues } from '@/features/wishlist/schema'
import { getErrorMessage, shouldShowError } from '@/lib/errors'
import type { Idea, TripDetails } from '@/types/domain'

function Notice({ tripId, icon, title, description }: { tripId: string; icon: LucideIcon; title: string; description: string }) {
  return (
    <Card>
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={
          <Link to={`/trips/${tripId}/wishlist`} className={buttonClasses('secondary')}>
            Back to wishlist
          </Link>
        }
      />
    </Card>
  )
}

function NewIdea({ tripId }: { tripId: string }) {
  const navigate = useNavigate()
  const create = useCreateIdea(tripId)
  return (
    <>
      <h2 className="mb-4 text-xl font-extrabold">Add idea</h2>
      <IdeaForm
        defaultValues={EMPTY_IDEA}
        submitLabel="Add idea"
        error={create.error}
        onSubmit={async (input) => {
          await create.mutateAsync(input)
          navigate(`/trips/${tripId}/wishlist`, { replace: true })
        }}
      />
    </>
  )
}

function EditForm({ idea }: { idea: Idea }) {
  const navigate = useNavigate()
  const update = useUpdateIdea(idea.tripId, idea.id)
  const remove = useDeleteIdea(idea.tripId, idea.id)
  const [confirming, setConfirming] = useState(false)
  const backToList = () => navigate(`/trips/${idea.tripId}/wishlist`, { replace: true })

  return (
    <>
      <h2 className="mb-4 text-xl font-extrabold">Edit idea</h2>
      <IdeaForm
        defaultValues={ideaToValues(idea)}
        submitLabel="Save changes"
        error={update.error}
        onSubmit={async (input) => {
          await update.mutateAsync(input)
          backToList()
        }}
      />
      <Button variant="ghost" className="mt-3 w-full text-negative" onClick={() => setConfirming(true)}>
        <Trash2 className="size-4" aria-hidden />
        Delete idea
      </Button>
      <ConfirmDialog
        open={confirming}
        title="Delete this idea?"
        confirmLabel="Delete"
        confirmVariant="danger"
        loading={remove.isPending}
        error={remove.error ? getErrorMessage(remove.error) : null}
        onConfirm={() => remove.mutate(undefined, { onSuccess: backToList })}
        onCancel={() => {
          setConfirming(false)
          remove.reset()
        }}
      >
        It will disappear from the wishlist for everyone. This can't be undone.
      </ConfirmDialog>
    </>
  )
}

function EditIdea({ data, ideaId }: { data: TripDetails; ideaId: string }) {
  const user = useSignedInUser()
  const { data: ideas, error, refetch } = useIdeas(data.trip.id)
  // Keep the idea as it was when the form opened. If someone deletes it meanwhile, the typed
  // text stays on screen and saving explains what happened.
  const [opened, setOpened] = useState<Idea | null>(null)
  const current = ideas?.find((i) => i.id === ideaId)
  if (!opened && current && canManageIdea(current, user.id, data.members)) setOpened(current)

  if (opened) return <EditForm idea={opened} />
  if (shouldShowError(error, !!ideas)) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (!ideas) return <Skeleton className="h-96 rounded-card" />
  if (!current) {
    return (
      <Notice
        tripId={data.trip.id}
        icon={SearchX}
        title="Idea not found"
        description="It may have been deleted, or the link is wrong."
      />
    )
  }
  return (
    <Notice
      tripId={data.trip.id}
      icon={Lock}
      title="You can't edit this idea"
      description="Only the person who added it or the trip owner can change it."
    />
  )
}

export function IdeaFormPage() {
  const { ideaId } = useParams()
  const { data } = useTripFromRoute()

  if (!data) return <Skeleton className="h-96 rounded-card" />
  if (data.trip.status === 'archived') {
    return (
      <Notice
        tripId={data.trip.id}
        icon={Archive}
        title="This trip is archived"
        description="Archived trips are read-only. The owner can restore it in the trip settings."
      />
    )
  }
  return ideaId ? <EditIdea key={ideaId} data={data} ideaId={ideaId} /> : <NewIdea tripId={data.trip.id} />
}
