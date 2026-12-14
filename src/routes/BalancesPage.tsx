import { ChevronDown, PartyPopper } from 'lucide-react'
import { Amount } from '@/components/ui/Amount'
import { BigAmount } from '@/components/ui/BigAmount'
import { Card } from '@/components/ui/Card'
import { CopyButton } from '@/components/ui/CopyButton'
import { EmptyState } from '@/components/ui/EmptyState'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSignedInUser } from '@/features/auth/useAuth'
import { BalanceRow } from '@/features/balances/BalanceRow'
import { settlementSummary } from '@/features/balances/summary'
import { TransferRow } from '@/features/balances/TransferRow'
import { absMinor, maxAbsNet } from '@/features/balances/utils'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { compareBigintDesc } from '@/lib/bigint'
import { cn } from '@/lib/cn'

export function BalancesPage() {
  const user = useSignedInUser()
  const { data } = useTripFromRoute()

  if (!data) return <Skeleton className="h-96 rounded-card" />

  const { trip, members, balances, transfers, totalMinor } = data
  const currency = trip.baseCurrency
  // Who gets back the most first, who owes the most last.
  const sorted = [...balances].sort((a, b) => compareBigintDesc(a.netMinor, b.netMinor))
  const maxAbs = maxAbsNet(balances)
  const myNet = balances.find((b) => b.userId === user.id)?.netMinor ?? 0n
  const involvesMe = (t: (typeof transfers)[number]) => t.fromUserId === user.id || t.toUserId === user.id

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-card bg-lime p-6 text-on-fill">
        <p className="text-sm font-medium opacity-70">Total trip expenses</p>
        <BigAmount minor={totalMinor} currency={currency} className="mt-1 text-5xl" />
        <p className="mt-4 rounded-2xl bg-on-fill/10 px-4 py-3 font-semibold">
          {myNet === 0n ? (
            "You're settled up."
          ) : (
            <>
              {myNet > 0n ? 'You get back ' : 'You owe '}
              <Amount minor={absMinor(myNet)} currency={currency} />
            </>
          )}
        </p>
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
        <SectionHeader
          title="Suggested transfers"
          action={
            totalMinor > 0n ? (
              <CopyButton value={settlementSummary(trip, members, sorted, transfers, totalMinor)} label="Copy summary" />
            ) : undefined
          }
        />
        <Card>
          {transfers.length === 0 ? (
            <EmptyState icon={PartyPopper} title="All settled up" description="Nobody owes anybody anything." />
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">
                A short list of payments that settles everything. Payments happen outside the app.
              </p>
              <ul className="flex flex-col gap-2">
                {transfers.map((t) => (
                  <li
                    key={`${t.fromUserId}-${t.toUserId}`}
                    className={cn('rounded-2xl', involvesMe(t) && 'ring-2 ring-violet')}
                    aria-label={involvesMe(t) ? 'Involves you' : undefined}
                  >
                    <TransferRow transfer={t} members={members} currency={currency} currentUserId={user.id} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </section>

      <details className="group rounded-card bg-surface p-5 shadow-soft">
        <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
          How is this calculated?
          <ChevronDown className="size-5 transition group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-3 flex flex-col gap-2 text-sm text-muted">
          <p>
            Every expense is converted to {currency} once, at the rate saved with it, so balances never change when
            exchange rates move.
          </p>
          <p>
            <span className="font-semibold text-text">Balance = what you paid − your share.</span> A positive balance
            means you get money back; a negative one means you owe. All balances add up to exactly zero.
          </p>
          <p>
            Suggested transfers follow a simple rule: whoever owes the most pays whoever is owed the most, until
            everyone is at zero. A group of 4 never needs more than 3 payments. Deleted expenses don't count.
          </p>
        </div>
      </details>
    </div>
  )
}
