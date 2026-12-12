import { ArrowUpRight, MapPin, Plus, Luggage } from 'lucide-react'
import { Link } from 'react-router'
import { AvatarStack } from '@/components/ui/Avatar'
import { BigAmount } from '@/components/ui/BigAmount'
import { buttonClasses } from '@/components/ui/button-classes'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCurrentUser } from '@/features/auth/useCurrentUser'
import { PendingInvitations } from '@/features/invitations/PendingInvitations'
import { useTripsRealtime } from '@/features/realtime/useRealtime'
import { useTrips } from '@/features/trips/hooks'
import { TripCard } from '@/features/trips/TripCard'
import { getTripTiming, todayIso } from '@/lib/dates'
import { formatDateRange } from '@/lib/format'
import type { TripSummary } from '@/types/domain'
import { shouldShowError } from '@/lib/errors'

function OngoingHero({ summary }: { summary: TripSummary }) {
  const { trip, members, totalMinor } = summary
  return (
    <Link
      to={`/trips/${trip.id}`}
      className="group relative mb-8 block overflow-hidden rounded-card bg-ink p-6 text-ink-fg shadow-float transition active:scale-[0.99]"
    >
      <div aria-hidden className="absolute -top-16 -right-10 size-48 rounded-full bg-violet/35 blur-2xl" />
      <div aria-hidden className="absolute -bottom-20 -left-10 size-48 rounded-full bg-lime/20 blur-2xl" />
      <div className="relative">
        <div className="flex items-start justify-between">
          <span className="sticker bg-lime">On the road</span>
          <span className="grid size-10 place-items-center rounded-full bg-ink-2 transition group-hover:rotate-45">
            <ArrowUpRight className="size-5" aria-hidden />
          </span>
        </div>
        <h2 className="mt-4 text-3xl font-extrabold">{trip.name}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-muted">
          <MapPin className="size-4" aria-hidden />
          {trip.destination ? `${trip.destination} · ` : ''}
          {formatDateRange(trip.startDate, trip.endDate)}
        </p>
        <p className="mt-6 text-sm text-ink-muted">Spent so far</p>
        <BigAmount minor={totalMinor} currency={trip.baseCurrency} className="mt-1 text-5xl" />
        <div className="mt-5 flex items-center justify-between">
          <AvatarStack people={members.map((m) => ({ id: m.userId, name: m.displayName }))} ringClassName="ring-ink" />
          <span className="text-sm text-ink-muted">{members.length} travellers</span>
        </div>
      </div>
    </Link>
  )
}

export function DashboardPage() {
  const user = useCurrentUser()
  const { data, error, isPending, refetch } = useTrips()
  useTripsRealtime()
  const today = todayIso()

  const active = data?.filter((s) => s.trip.status === 'active') ?? []
  const archived = data?.filter((s) => s.trip.status === 'archived') ?? []
  const ongoing = active.find((s) => getTripTiming(s.trip.startDate, s.trip.endDate, today) === 'ongoing')

  return (
    <div>
      <header className="mb-6">
        <p className="text-muted">Hi, {user.displayName.split(' ')[0]} 👋</p>
        <h1 className="mt-1 text-4xl leading-[1.05] font-extrabold sm:text-5xl">
          Where to <span className="text-violet">next?</span>
        </h1>
      </header>

      {shouldShowError(error, !!data) ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading trips">
          <Skeleton className="h-64 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
        </div>
      ) : (
        <>
          <PendingInvitations />
          {ongoing && <OngoingHero summary={ongoing} />}

          <section>
            <SectionHeader
              title="Your trips"
              action={
                <Link to="/trips/new" className={buttonClasses('primary', 'sm')}>
                  <Plus className="size-4" aria-hidden />
                  New trip
                </Link>
              }
            />
            {active.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Luggage}
                  title="No trips yet"
                  description="Create a trip and invite your friends to start splitting expenses."
                  action={
                    <Link to="/trips/new" className={buttonClasses('primary')}>
                      Create your first trip
                    </Link>
                  }
                />
              </Card>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {active.map((summary, i) => (
                  <TripCard key={summary.trip.id} summary={summary} index={i} today={today} />
                ))}
              </div>
            )}
            <p className="mt-4 text-center text-sm text-muted">
              <Link to="/join" className="font-semibold text-text underline-offset-4 hover:underline">
                Have an invitation code?
              </Link>
            </p>
          </section>

          {archived.length > 0 && (
            <section className="mt-10">
              <SectionHeader title="Archived" />
              <div className="grid gap-4 sm:grid-cols-2">
                {archived.map((summary, i) => (
                  <TripCard key={summary.trip.id} summary={summary} index={i} today={today} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
