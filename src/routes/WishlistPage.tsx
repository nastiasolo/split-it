import { Plus, Sparkles } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router'
import { buttonClasses } from '@/components/ui/button-classes'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSignedInUser } from '@/features/auth/useAuth'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { useIdeas } from '@/features/wishlist/hooks'
import { IdeaRow } from '@/features/wishlist/IdeaRow'
import { canManageIdea, ideaAuthor, splitIdeas } from '@/features/wishlist/ideas'
import { shouldShowError } from '@/lib/errors'
import type { Idea, TripDetails } from '@/types/domain'

function Wishlist({ data }: { data: TripDetails }) {
  const user = useSignedInUser()
  const { trip, members } = data
  const archived = trip.status === 'archived'
  const { data: ideas, error, refetch } = useIdeas(trip.id)
  const movedIdRef = useRef<string | null>(null)

  const rows = (list: Idea[]) => (
    <Card className="py-2">
      <ul className="divide-y divide-border">
        {list.map((idea) => (
          <IdeaRow
            key={idea.id}
            idea={idea}
            author={ideaAuthor(idea, user.id, members)}
            canManage={canManageIdea(idea, user.id, members)}
            readOnly={archived}
            movedIdRef={movedIdRef}
          />
        ))}
      </ul>
    </Card>
  )

  let content
  if (shouldShowError(error, !!ideas)) {
    content = <ErrorState error={error} onRetry={() => void refetch()} />
  } else if (!ideas) {
    content = <Skeleton className="h-64 rounded-card" />
  } else if (ideas.length === 0) {
    content = (
      <Card>
        <EmptyState
          icon={Sparkles}
          title="No ideas yet"
          description={archived ? 'This trip has no ideas.' : 'Add the first thing you want to see or do.'}
        />
      </Card>
    )
  } else {
    const { open, done } = splitIdeas(ideas)
    content = (
      <>
        {open.length > 0 && rows(open)}
        {done.length > 0 && (
          <section>
            <h3 className="mb-1 px-1 font-sans text-sm font-semibold text-muted">Done</h3>
            {rows(done)}
          </section>
        )}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionHeader
        title="Wishlist"
        action={
          !archived && (
            <Link to={`/trips/${trip.id}/wishlist/new`} className={buttonClasses('primary', 'sm')}>
              <Plus className="size-4" aria-hidden />
              Add idea
            </Link>
          )
        }
      />
      {content}
    </div>
  )
}

export function WishlistPage() {
  const { data } = useTripFromRoute()
  return data ? <Wishlist data={data} /> : <Skeleton className="h-96 rounded-card" />
}
