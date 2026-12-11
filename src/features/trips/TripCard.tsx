import { ArrowUpRight, Plane } from 'lucide-react'
import { Link } from 'react-router'
import { Amount } from '@/components/ui/Amount'
import { AvatarStack } from '@/components/ui/Avatar'
import { absMinor } from '@/features/balances/utils'
import { cn } from '@/lib/cn'
import { getTripTiming, TRIP_TIMING_LABEL } from '@/lib/dates'
import { formatDateRange } from '@/lib/format'
import type { TripSummary } from '@/types/domain'

const FILLS = ['bg-lime text-on-fill', 'bg-violet text-on-fill', 'bg-surface text-text shadow-soft'] as const

interface TripCardProps {
  summary: TripSummary
  index: number
  today: string
}

export function TripCard({ summary, index, today }: TripCardProps) {
  const { trip, members, myNetMinor, totalMinor } = summary
  const archived = trip.status === 'archived'
  const fill = archived ? 'bg-surface text-text shadow-soft' : (FILLS[index % FILLS.length] ?? FILLS[0])
  const onFill = !archived && index % FILLS.length !== 2
  const timing = getTripTiming(trip.startDate, trip.endDate, today)

  return (
    <Link
      to={`/trips/${trip.id}`}
      className={cn(
        'group relative flex flex-col gap-5 overflow-hidden rounded-card p-5 transition',
        'hover:-translate-y-0.5 active:scale-[0.99]',
        fill,
        archived && 'opacity-80',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'grid size-12 shrink-0 place-items-center rounded-full',
            onFill ? 'bg-on-fill text-white' : 'bg-ink text-ink-fg',
          )}
        >
          <Plane className="size-5" aria-hidden />
        </span>
        <span
          className={cn(
            'grid size-10 place-items-center rounded-full transition group-hover:rotate-45',
            onFill ? 'bg-white/50' : 'bg-surface-2',
          )}
        >
          <ArrowUpRight className="size-5" aria-hidden />
        </span>
      </div>

      <div className="min-w-0">
        <h3 className="truncate text-2xl leading-tight font-extrabold">{trip.name}</h3>
        <p className={cn('mt-1 truncate text-sm', onFill ? 'text-on-fill/70' : 'text-muted')}>
          {trip.destination ? `${trip.destination} · ` : ''}
          {formatDateRange(trip.startDate, trip.endDate)}
        </p>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 text-sm">
          <p className={onFill ? 'text-on-fill/70' : 'text-muted'}>
            {archived ? 'Archived' : TRIP_TIMING_LABEL[timing]} · {summary.expenseCount} expenses
          </p>
          <p className="font-semibold">
            <Amount minor={totalMinor} currency={trip.baseCurrency} /> spent
          </p>
          {myNetMinor !== 0n && (
            <p className={cn('font-semibold', !onFill && (myNetMinor > 0n ? 'text-positive' : 'text-negative'))}>
              {myNetMinor > 0n ? 'You get back ' : 'You owe '}
              <Amount minor={absMinor(myNetMinor)} currency={trip.baseCurrency} />
            </p>
          )}
        </div>
        <AvatarStack
          people={members.map((m) => ({ id: m.userId, name: m.displayName }))}
          // A white ring keeps avatars visible even when their colour matches the card's.
          ringClassName={onFill ? 'ring-white' : 'ring-surface'}
        />
      </div>
    </Link>
  )
}
