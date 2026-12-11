import { UserMinus } from 'lucide-react'
import { useState } from 'react'
import { Amount } from '@/components/ui/Amount'
import { Avatar } from '@/components/ui/Avatar'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { Skeleton } from '@/components/ui/Skeleton'
import { useSignedInUser } from '@/features/auth/useAuth'
import { InvitePanel } from '@/features/invitations/InvitePanel'
import { OpenInvitations } from '@/features/invitations/OpenInvitations'
import { useTripMutations } from '@/features/trips/hooks'
import { useTripFromRoute } from '@/features/trips/useTripParam'
import { getErrorMessage } from '@/lib/errors'
import type { TripMember } from '@/types/domain'

export function MembersPage() {
  const user = useSignedInUser()
  const { data } = useTripFromRoute()
  const { removeMember } = useTripMutations(data?.trip.id ?? '')
  const [toRemove, setToRemove] = useState<TripMember | null>(null)

  if (!data) return <Skeleton className="h-96 rounded-card" />

  const { trip, members, balances, expenses } = data
  const archived = trip.status === 'archived'
  const isOwner = members.some((m) => m.userId === user.id && m.role === 'owner')
  // Mirrors the database rule: people who are part of an expense can't be removed.
  const inExpenses = new Set(expenses.flatMap((e) => [e.paidBy, ...e.splits.map((s) => s.userId)]))

  const closeDialog = () => {
    setToRemove(null)
    removeMember.reset()
  }

  const confirmRemove = async () => {
    if (!toRemove) return
    try {
      await removeMember.mutateAsync(toRemove.userId)
      closeDialog()
    } catch {
      // shown in the dialog
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {isOwner && !archived && <InvitePanel tripId={trip.id} tripName={trip.name} />}
      {!isOwner && !archived && (
        <p className="rounded-2xl bg-violet-soft p-4 text-sm">
          Want to bring someone along? Ask the trip owner for an invitation.
        </p>
      )}

      <section>
        <SectionHeader title={`Members (${members.length})`} />
        <Card className="py-2">
          <ul>
            {members.map((m) => {
              const balance = balances.find((b) => b.userId === m.userId)
              const removable = isOwner && !archived && m.role !== 'owner' && !inExpenses.has(m.userId)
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
                  {removable && (
                    <button
                      type="button"
                      onClick={() => setToRemove(m)}
                      aria-label={`Remove ${m.displayName}`}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-negative"
                    >
                      <UserMinus className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
        {isOwner && !archived && members.length > 1 && (
          <p className="mt-2 px-1 text-xs text-muted">People who are part of an expense can't be removed.</p>
        )}
      </section>

      {isOwner && !archived && <OpenInvitations tripId={trip.id} />}

      <ConfirmDialog
        open={toRemove !== null}
        title={`Remove ${toRemove?.displayName ?? ''}?`}
        confirmLabel="Remove"
        confirmVariant="danger"
        loading={removeMember.isPending}
        error={removeMember.error ? getErrorMessage(removeMember.error) : null}
        onConfirm={() => void confirmRemove()}
        onCancel={closeDialog}
      >
        They'll lose access to {trip.name}. You can invite them again later.
      </ConfirmDialog>
    </div>
  )
}
