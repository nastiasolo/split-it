import { CircleCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClasses } from '@/components/ui/button-classes'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { shouldShowError } from '@/lib/errors'
import type { TripMember } from '@/types/domain'
import { useIdeas } from './hooks'
import { ideaAuthor, splitIdeas } from './ideas'

const PREVIEW_COUNT = 3

interface WishlistPreviewProps {
  tripId: string
  members: TripMember[]
  currentUserId: string
  archived: boolean
}

/** The wishlist block on the trip overview. Loads (and fails) independently of the trip. */
export function WishlistPreview({ tripId, members, currentUserId, archived }: WishlistPreviewProps) {
  const { data: ideas, error, refetch } = useIdeas(tripId)
  const base = `/trips/${tripId}/wishlist`

  let content
  if (shouldShowError(error, !!ideas)) {
    content = <ErrorState error={error} onRetry={() => void refetch()} />
  } else if (!ideas) {
    content = <Skeleton className="my-3 h-24" />
  } else if (ideas.length === 0) {
    content = (
      <EmptyState
        icon={Sparkles}
        title="No ideas yet"
        description={archived ? 'This trip has no ideas.' : 'Collect what everyone wants to see and do.'}
        action={
          !archived && (
            <Link to={`${base}/new`} className={buttonClasses('lime', 'sm')}>
              Add idea
            </Link>
          )
        }
      />
    )
  } else {
    const { open } = splitIdeas(ideas)
    content =
      open.length === 0 ? (
        <p className="flex items-center gap-2 py-3 font-semibold">
          <CircleCheck className="size-5 text-positive" aria-hidden />
          All ideas are done
        </p>
      ) : (
        <ul>
          {open.slice(0, PREVIEW_COUNT).map((idea) => (
            <li key={idea.id} className="py-2.5">
              <p className="truncate font-semibold">{idea.title}</p>
              <p className="truncate text-sm text-muted">{ideaAuthor(idea, currentUserId, members)}</p>
            </li>
          ))}
        </ul>
      )
  }

  return (
    <section aria-label="Wishlist">
      <SectionHeader
        title="Wishlist"
        action={
          <Link to={base} aria-label="View all ideas" className="text-sm font-semibold text-muted hover:text-text">
            View all
          </Link>
        }
      />
      <Card className="py-2">{content}</Card>
    </section>
  )
}
