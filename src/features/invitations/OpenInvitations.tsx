import { Hash, Link2, Mail, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { getErrorMessage, shouldShowError } from '@/lib/errors'
import { formatLocalDate } from '@/lib/format'
import type { InvitationKind } from './api'
import { useRevokeInvitation, useTripInvitations } from './hooks'

const KIND: Record<InvitationKind, { icon: LucideIcon; label: string }> = {
  link: { icon: Link2, label: 'Invitation link' },
  code: { icon: Hash, label: 'Invitation code' },
  email: { icon: Mail, label: 'Email invitation' },
}

/** Owner-only list of invitations that can still be used, with revoke. */
export function OpenInvitations({ tripId }: { tripId: string }) {
  const { data, error } = useTripInvitations(tripId, true)
  const revoke = useRevokeInvitation(tripId)

  if (shouldShowError(error, !!data)) return <p className="text-sm text-negative">{getErrorMessage(error)}</p>
  if (!data || data.length === 0) return null

  return (
    <section>
      <SectionHeader title={`Open invitations (${data.length})`} />
      <Card className="py-2">
        <ul>
          {data.map((inv) => {
            const { icon: Icon, label } = KIND[inv.kind]
            const revoking = revoke.isPending && revoke.variables === inv.id
            return (
              <li key={inv.id} className="flex items-center gap-3 py-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-violet-soft">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{inv.invitedEmail ?? label}</p>
                  <p className="text-sm text-muted">
                    {inv.invitedEmail ? `${label} · ` : ''}Expires {formatLocalDate(inv.expiresAt)}
                  </p>
                </div>
                <Button variant="ghost" size="sm" loading={revoking} onClick={() => revoke.mutate(inv.id)}>
                  Revoke
                </Button>
              </li>
            )
          })}
        </ul>
        {revoke.error && (
          <p role="alert" className="pb-2 text-sm text-negative">
            {getErrorMessage(revoke.error)}
          </p>
        )}
      </Card>
    </section>
  )
}
