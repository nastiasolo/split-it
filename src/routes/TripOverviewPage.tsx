import { ArrowLeftRight, CalendarDays, MapPin, Plus, ReceiptText, UserPlus, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Amount } from '@/components/ui/Amount'
import { AvatarStack } from '@/components/ui/Avatar'
import { BigAmount } from '@/components/ui/BigAmount'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSignedInUser } from '@/features/auth/useAuth'
import { BalanceRow } from '@/features/balances/BalanceRow'
import { absMinor, maxAbsNet } from '@/features/balances/utils'
import { ExpenseRow } from '@/features/expenses/ExpenseRow'
import { WishlistPreview } from '@/features/wishlist/WishlistPreview'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { cn } from '@/lib/cn'
import { getTripTiming, todayIso, TRIP_TIMING_LABEL } from '@/lib/dates'
import { formatDateRange } from '@/lib/format'

function QuickAction({ to, label, icon: Icon, fill }: { to: string; label: string; icon: LucideIcon; fill: string }) {
  return (
    <Link
      to={to}
      className="flex flex-col items-center gap-2 rounded-3xl bg-surface px-2 py-4 text-sm font-semibold shadow-soft transition hover:bg-surface-2 active:scale-[0.97]"
    >
      <span className={cn('grid size-11 place-items-center rounded-full text-on-fill', fill)}>
        <Icon className="size-5" aria-hidden />
      </span>
      {label}
    </Link>
  )
}

export function TripOverviewPage() {
  const user = useSignedInUser()
  const { data } = useTripFromRoute()

  if (!data) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-60 rounded-card" />
        <Skeleton className="h-14" />
        <Skeleton className="h-40 rounded-card" />
      </div>
    )
  }

  const { trip, members, expenses, balances, totalMinor } = data
  const archived = trip.status === 'archived'
  const timing = getTripTiming(trip.startDate, trip.endDate, todayIso())
  const me = balances.find((b) => b.userId === user.id)
  const maxAbs = maxAbsNet(balances)
  const base = `/trips/${trip.id}`

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-card bg-ink p-6 text-ink-fg shadow-float">
        <div aria-hidden className="absolute -top-20 -right-16 size-56 rounded-full bg-violet/30 blur-2xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            {trip.destination && (
              <span className="flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden />
                {trip.destination}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden />
              {formatDateRange(trip.startDate, trip.endDate)}
            </span>
          </div>
          <p className="mt-6 text-sm text-ink-muted">Total expenses</p>
          <BigAmount minor={totalMinor} currency={trip.baseCurrency} className="mt-1 text-5xl" />
          <div className="mt-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AvatarStack people={members.map((m) => ({ id: m.userId, name: m.displayName }))} ringClassName="ring-ink" />
              <span className="text-sm text-ink-muted">{members.length} people</span>
            </div>
            <span className={cn('sticker', archived ? 'bg-surface-2 text-text' : 'bg-lime')}>
              {archived ? 'Archived' : TRIP_TIMING_LABEL[timing]}
            </span>
          </div>
        </div>
      </section>

      {!archived && (
        <div className="grid grid-cols-3 gap-2">
          <QuickAction to={`${base}/expenses/new`} label="Add expense" icon={Plus} fill="bg-lime" />
          <QuickAction to={`${base}/members`} label="Invite" icon={UserPlus} fill="bg-violet" />
          <QuickAction to={`${base}/balances`} label="Settle up" icon={ArrowLeftRight} fill="bg-pink" />
        </div>
      )}

      {me && me.netMinor !== 0n && (
        <Card className={cn('flex items-center justify-between gap-4', me.netMinor > 0n ? 'bg-positive-soft' : 'bg-negative-soft')}>
          <div>
            <p className="text-sm font-medium">{me.netMinor > 0n ? 'You get back' : 'You owe'}</p>
            <Amount
              minor={absMinor(me.netMinor)}
              currency={trip.baseCurrency}
              className={cn('font-display text-3xl font-extrabold', me.netMinor > 0n ? 'text-positive' : 'text-negative')}
            />
          </div>
          <Link to={`${base}/balances`} className="text-sm font-semibold underline-offset-4 hover:underline">
            See details
          </Link>
        </Card>
      )}

      <section>
        <SectionHeader
          title="Balances"
          action={<Link to={`${base}/balances`} className="text-sm font-semibold text-muted hover:text-text">View all</Link>}
        />
        <Card className="py-2">
          {balances.map((b) => (
            <BalanceRow
              key={b.userId}
              balance={b}
              member={members.find((m) => m.userId === b.userId)}
              currency={trip.baseCurrency}
              isMe={b.userId === user.id}
              maxAbs={maxAbs}
            />
          ))}
        </Card>
      </section>

      <WishlistPreview tripId={trip.id} members={members} currentUserId={user.id} archived={archived} />

      <section>
        <SectionHeader
          title="Recent expenses"
          action={
            expenses.length > 0 && (
              <Link to={`${base}/expenses`} className="text-sm font-semibold text-muted hover:text-text">
                View all
              </Link>
            )
          }
        />
        <Card className="py-2">
          {expenses.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No expenses yet"
              description={archived ? 'This trip has no expenses.' : 'Tap + to add the first one.'}
            />
          ) : (
            expenses.slice(0, 4).map((e) => (
              <ExpenseRow key={e.id} expense={e} members={members} currentUserId={user.id} />
            ))
          )}
        </Card>
      </section>
    </div>
  )
}
