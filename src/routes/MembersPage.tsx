import { Hash, Link2, Mail, type LucideIcon } from 'lucide-react'
import { Amount } from '@/components/ui/Amount'
import { Avatar } from '@/components/ui/Avatar'
import { Card } from '@/components/ui/Card'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useCurrentUser } from '@/features/auth/useCurrentUser'
import { useTripFromRoute } from '@/features/trips/useTripParam'

function InviteOption({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <button
      type="button"
      disabled
      title="Coming soon"
      className="flex items-center gap-2 rounded-full bg-on-fill py-1.5 pr-4 pl-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="grid size-8 place-items-center rounded-full bg-white/15">
        <Icon className="size-4" aria-hidden />
      </span>
      {label}
    </button>
  )
}

export function MembersPage() {
  const user = useCurrentUser()
  const { data } = useTripFromRoute()

  if (!data) return <Skeleton className="h-96 rounded-card" />

  const { trip, members, balances } = data
  const archived = trip.status === 'archived'

  return (
    <div className="flex flex-col gap-6">
      {!archived && (
        <section className="rounded-card bg-violet p-6 text-on-fill">
          <span className="sticker bg-lime">Bring friends</span>
          <h2 className="mt-3 text-2xl font-extrabold">Invite to {trip.name}</h2>
          <p className="mt-1 max-w-sm text-sm opacity-75">
            Share a link, a short code, or send an email invitation. Everyone needs to sign in before joining.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <InviteOption icon={Link2} label="Copy link" />
            <InviteOption icon={Hash} label="Show code" />
            <InviteOption icon={Mail} label="Invite by email" />
          </div>
          <p className="mt-3 text-xs font-medium opacity-70">Invitations are coming soon.</p>
        </section>
      )}

      <section>
        <SectionHeader title={`Members (${members.length})`} />
        <Card className="py-2">
          <ul>
            {members.map((m) => {
              const balance = balances.find((b) => b.userId === m.userId)
              return (
                <li key={m.userId} className="flex items-center gap-3 py-3">
                  <Avatar id={m.userId} name={m.displayName} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate font-semibold">
                      {m.displayName}
                      {m.userId === user.id && <span className="text-xs font-medium text-muted">(you)</span>}
                      {m.role === 'owner' && (
                        <span className="rounded-full bg-lime px-2 py-0.5 text-[11px] font-bold text-on-fill">Owner</span>
                      )}
                    </p>
                    <p className="text-sm text-muted">
                      Paid <Amount minor={balance?.paidMinor ?? 0n} currency={trip.baseCurrency} />
                    </p>
                  </div>
                  <div className="text-right">
                    <Amount
                      minor={balance?.netMinor ?? 0n}
                      currency={trip.baseCurrency}
                      tone="balance"
                      className="font-display font-bold"
                    />
                    <p className="text-xs text-muted">balance</p>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </section>
    </div>
  )
}
