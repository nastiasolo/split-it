import { PartyPopper } from 'lucide-react'
import { BigAmount } from '@/components/ui/BigAmount'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCurrentUser } from '@/features/auth/useCurrentUser'
import { BalanceRow } from '@/features/balances/BalanceRow'
import { TransferRow } from '@/features/balances/TransferRow'
import { maxAbsNet } from '@/features/balances/utils'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { compareBigintDesc } from '@/lib/bigint'

export function BalancesPage() {
  const user = useCurrentUser()
  const { data } = useTripFromRoute()

  if (!data) return <Skeleton className="h-96 rounded-card" />

  const { trip, members, balances, transfers, totalMinor } = data
  const currency = trip.baseCurrency
  // Who gets back the most first, who owes the most last.
  const sorted = [...balances].sort((a, b) => compareBigintDesc(a.netMinor, b.netMinor))
  const maxAbs = maxAbsNet(balances)

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-card bg-lime p-6 text-on-fill">
        <p className="text-sm font-medium opacity-70">Total trip expenses</p>
        <BigAmount minor={totalMinor} currency={currency} className="mt-1 text-5xl" />
        <p className="mt-3 text-sm opacity-70">All amounts are converted to {currency}, the trip's base currency.</p>
      </section>

      <section>
        <SectionHeader title="Who owes what" />
        <Card className="py-2">
          {sorted.map((b) => (
            <BalanceRow
              key={b.userId}
              balance={b}
              member={members.find((m) => m.userId === b.userId)}
              currency={currency}
              isMe={b.userId === user.id}
              maxAbs={maxAbs}
              detailed
            />
          ))}
        </Card>
      </section>

      <section>
        <SectionHeader title="Suggested transfers" />
        <Card>
          {transfers.length === 0 ? (
            <EmptyState icon={PartyPopper} title="All settled up" description="Nobody owes anybody anything." />
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">
                The fewest payments needed to settle everything. Payments happen outside the app.
              </p>
              <div className="flex flex-col gap-2">
                {transfers.map((t) => (
                  <TransferRow
                    key={`${t.fromUserId}-${t.toUserId}`}
                    transfer={t}
                    members={members}
                    currency={currency}
                    currentUserId={user.id}
                  />
                ))}
              </div>
            </>
          )}
        </Card>
      </section>
    </div>
  )
}
