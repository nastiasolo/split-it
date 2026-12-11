import { Mail } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/Button'
import { getErrorMessage } from '@/lib/errors'
import { formatDateRange } from '@/lib/format'
import { useAcceptEmailInvitation, useMyInvitations } from './hooks'

/** Email invitations addressed to the signed-in user, shown on the dashboard. */
export function PendingInvitations() {
  const navigate = useNavigate()
  const { data } = useMyInvitations()
  const accept = useAcceptEmailInvitation()

  if (!data || data.length === 0) return null

  const join = async (invitationId: string) => {
    try {
      const tripId = await accept.mutateAsync(invitationId)
      navigate(`/trips/${tripId}`)
    } catch {
      // shown below
    }
  }

  return (
    <section aria-label="Invitations" className="mb-8 flex flex-col gap-3">
      {data.map((inv) => (
        <div key={inv.id} className="flex items-center gap-3 rounded-card bg-lime p-4 text-on-fill">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-on-fill text-white">
            <Mail className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{inv.tripName}</p>
            <p className="truncate text-sm opacity-75">
              {inv.inviterName} invited you · {formatDateRange(inv.startDate, inv.endDate)}
            </p>
          </div>
          <Button
            size="sm"
            loading={accept.isPending && accept.variables === inv.id}
            onClick={() => void join(inv.id)}
            className="bg-on-fill text-white"
          >
            Join
          </Button>
        </div>
      ))}
      {accept.error && (
        <p role="alert" className="text-sm text-negative">
          {getErrorMessage(accept.error)}
        </p>
      )}
    </section>
  )
}
