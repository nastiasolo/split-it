import { CalendarDays, MapPin, TicketCheck, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { buttonClasses } from '@/components/ui/button-classes'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ErrorState } from '@/components/ui/ErrorState'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { JOIN_STATUS_MESSAGE, type InvitationPreview } from '@/features/invitations/api'
import { parseJoinInput } from '@/features/invitations/parse'
import { useAcceptInvitation, useInvitationPreview } from '@/features/invitations/hooks'
import { getErrorMessage } from '@/lib/errors'
import { formatDateRange } from '@/lib/format'

function InvitationCard({ secret, preview }: { secret: string; preview: InvitationPreview }) {
  const navigate = useNavigate()
  const accept = useAcceptInvitation()
  const [refusal, setRefusal] = useState<string | null>(null)

  const join = async () => {
    setRefusal(null)
    try {
      const result = await accept.mutateAsync(secret)
      if ((result.status === 'ok' || result.status === 'already_member') && result.tripId) {
        navigate(`/trips/${result.tripId}`, { replace: true })
      } else if (result.status !== 'ok') {
        setRefusal(JOIN_STATUS_MESSAGE[result.status])
      }
    } catch {
      // shown below
    }
  }

  if (preview.status === 'invalid' || preview.status === 'rate_limited') {
    return (
      <Card className="flex flex-col items-start gap-3">
        <h2 className="text-lg font-bold">We couldn't open this invitation</h2>
        <p className="text-sm text-muted">{JOIN_STATUS_MESSAGE[preview.status]}</p>
        <Link to="/" className={buttonClasses('secondary', 'sm')}>
          Go to my trips
        </Link>
      </Card>
    )
  }

  return (
    <section className="relative overflow-hidden rounded-card bg-ink p-6 text-ink-fg shadow-float">
      <div aria-hidden className="absolute -top-16 -right-10 size-48 rounded-full bg-violet/35 blur-2xl" />
      <div className="relative">
        <span className="sticker bg-lime">You're invited</span>
        <h2 className="mt-4 text-3xl font-extrabold">{preview.tripName}</h2>
        <ul className="mt-3 flex flex-col gap-1.5 text-sm text-ink-muted">
          {preview.destination && (
            <li className="flex items-center gap-2">
              <MapPin className="size-4" aria-hidden />
              {preview.destination}
            </li>
          )}
          {preview.startDate && preview.endDate && (
            <li className="flex items-center gap-2">
              <CalendarDays className="size-4" aria-hidden />
              {formatDateRange(preview.startDate, preview.endDate)}
            </li>
          )}
          <li className="flex items-center gap-2">
            <Users className="size-4" aria-hidden />
            {preview.memberCount === 1 ? '1 traveller' : `${preview.memberCount ?? 0} travellers`}
            {preview.inviterName ? ` · invited by ${preview.inviterName}` : ''}
          </li>
        </ul>

        <div className="mt-6">
          {preview.status === 'ok' ? (
            <Button variant="lime" size="lg" className="w-full" loading={accept.isPending} onClick={() => void join()}>
              Join trip
            </Button>
          ) : preview.status === 'already_member' && preview.tripId ? (
            <>
              <p className="mb-3 text-sm">{JOIN_STATUS_MESSAGE.already_member}</p>
              <Link to={`/trips/${preview.tripId}`} className={buttonClasses('lime', 'lg', 'w-full')}>
                Open trip
              </Link>
            </>
          ) : (
            <p className="text-sm">{JOIN_STATUS_MESSAGE.archived}</p>
          )}
          {(refusal ?? accept.error) && (
            <p role="alert" className="mt-3 text-sm font-semibold text-pink">
              {refusal ?? getErrorMessage(accept.error)}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

function InvitationLookup({ secret }: { secret: string }) {
  const { data, error, isPending, refetch } = useInvitationPreview(secret)
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />
  if (isPending) return <Skeleton className="h-72 rounded-card" aria-label="Checking invitation" />
  return <InvitationCard secret={secret} preview={data} />
}

function CodeEntry({ onCode }: { onCode: (code: string) => void }) {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = parseJoinInput(value)
    if (!parsed) return setError('Enter the 8-character code, like ABCD-EFGH.')
    if (parsed.kind === 'token') return navigate(`/join/${parsed.value}`)
    onCode(parsed.value)
  }

  return (
    <Card>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Input
          label="Invitation code"
          hint="You can also paste an invitation link here."
          placeholder="ABCD-EFGH"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="font-mono tracking-widest uppercase"
          value={value}
          error={error ?? undefined}
          onChange={(e) => {
            setValue(e.target.value)
            setError(null)
          }}
        />
        <Button type="submit" size="lg">
          Find trip
        </Button>
      </form>
    </Card>
  )
}

export function JoinPage() {
  const { token } = useParams()
  const [code, setCode] = useState<string | null>(null)
  const secret = token ?? code

  return (
    <div className="flex flex-col gap-5">
      <header>
        <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-lime text-on-fill">
          <TicketCheck className="size-6" aria-hidden />
        </div>
        <h1 className="text-3xl font-extrabold">Join a trip</h1>
        {!token && <p className="mt-1 text-muted">Enter the code the trip owner shared with you.</p>}
      </header>

      {!token && !code && <CodeEntry onCode={setCode} />}
      {secret && <InvitationLookup key={secret} secret={secret} />}
      {code && !token && (
        <Button variant="ghost" className="self-start" onClick={() => setCode(null)}>
          Use a different code
        </Button>
      )}
    </div>
  )
}
