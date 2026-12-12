import { Archive, ArrowLeft, Settings2 } from 'lucide-react'
import { Link, Outlet, useParams } from 'react-router'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useTripRealtime } from '@/features/realtime/useRealtime'
import { useTripDetails } from '@/features/trips/hooks'
import { TripNav } from './TripNav'
import { shouldShowError } from '@/lib/errors'

const iconButton =
  'grid size-11 shrink-0 place-items-center rounded-full bg-surface shadow-soft transition hover:bg-surface-2'

/** Layout for /trips/:tripId/*: header, archived notice, page, floating nav. */
export function TripLayout() {
  const { tripId = '' } = useParams()
  const { data, error, refetch } = useTripDetails(tripId)
  useTripRealtime(tripId)

  if (shouldShowError(error, !!data)) return <ErrorState error={error} onRetry={() => void refetch()} />

  const archived = data?.trip.status === 'archived'

  return (
    <div className="pb-28">
      <div className="mb-5 flex items-center gap-3">
        <Link to="/" aria-label="All trips" className={iconButton}>
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          {!data ? (
            <Skeleton className="h-7 w-48" />
          ) : (
            <h1 className="truncate text-2xl font-extrabold">{data.trip.name}</h1>
          )}
        </div>
        <Link to={`/trips/${tripId}/settings`} aria-label="Trip settings" className={iconButton}>
          <Settings2 className="size-5" aria-hidden />
        </Link>
      </div>

      {archived && (
        <div className="mb-5 flex items-center gap-3 rounded-2xl bg-violet-soft p-3 text-sm">
          <Archive className="size-5 shrink-0" aria-hidden />
          <p>
            <span className="font-semibold">This trip is archived.</span> You can view everything, but nothing can be
            changed.
          </p>
        </div>
      )}

      <Outlet />
      <TripNav tripId={tripId} canAdd={!!data && !archived} />
    </div>
  )
}
