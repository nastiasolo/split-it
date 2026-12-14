import { zodResolver } from '@hookform/resolvers/zod'
import { Hash, Link2, Mail, Share2, X, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from '@/lib/zod'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/CopyButton'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import { formatLocalDate } from '@/lib/format'
import { formatInvitationCode, invitationUrl, type CreatedInvitation, type InvitationKind } from './api'
import { useCreateInvitation } from './hooks'

const emailFormSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254, 'Enter a valid email address.'),
})
type EmailForm = z.infer<typeof emailFormSchema>

function OptionButton({
  icon: Icon,
  label,
  active,
  onClick,
  loading,
}: {
  icon: LucideIcon
  label: string
  active: boolean
  onClick: () => void
  loading?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm font-semibold transition disabled:opacity-60',
        active ? 'bg-lime text-on-fill' : 'bg-on-fill text-white hover:opacity-90',
      )}
    >
      <span className={cn('grid size-8 place-items-center rounded-full', active ? 'bg-on-fill/10' : 'bg-white/15')}>
        <Icon className="size-4" aria-hidden />
      </span>
      {label}
    </button>
  )
}

const expiryText = (iso: string) => `Valid until ${formatLocalDate(iso)}.`

function ShownOnceNote() {
  return <p className="text-xs opacity-75">For security we only store a scrambled copy, so this can't be shown again. Create a new one any time.</p>
}

function LinkResult({ invitation }: { invitation: CreatedInvitation }) {
  const url = invitationUrl(invitation.secret)
  const canShare = typeof navigator.share === 'function'
  return (
    <div className="flex flex-col gap-3">
      {invitation.kind === 'email' && (
        <p className="text-sm">
          Invitation for <span className="font-semibold">{invitation.email}</span> created. They'll see it on their
          dashboard after logging in with that email. Emails aren't sent automatically yet, so send them this link too:
        </p>
      )}
      <input
        readOnly
        value={url}
        aria-label="Invitation link"
        onFocus={(e) => e.currentTarget.select()}
        className="h-11 w-full rounded-xl bg-white/90 px-3 font-mono text-sm text-on-fill outline-none"
      />
      <div className="flex flex-wrap gap-2">
        <CopyButton value={url} label="Copy link" variant="lime" />
        {canShare && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void navigator.share({ title: 'Join my trip on Split It', url }).catch(() => {})}
          >
            <Share2 className="size-4" aria-hidden />
            Share
          </Button>
        )}
      </div>
      <p className="text-sm">
        {expiryText(invitation.expiresAt)}{' '}
        {invitation.kind === 'email' ? 'Only that email address can use it.' : 'Anyone with the link can join after logging in.'}
      </p>
      <ShownOnceNote />
    </div>
  )
}

function CodeResult({ invitation }: { invitation: CreatedInvitation }) {
  const code = formatInvitationCode(invitation.secret)
  return (
    <div className="flex flex-col gap-3">
      <p className="font-display text-3xl font-extrabold tracking-[0.12em] whitespace-nowrap sm:text-4xl" aria-label={`Invitation code ${code.split('').join(' ')}`}>
        {code}
      </p>
      <div>
        <CopyButton value={code} label="Copy code" variant="lime" />
      </div>
      <p className="text-sm">
        {expiryText(invitation.expiresAt)} Friends open Split It, tap “Have an invitation code?” and enter it.
      </p>
      <ShownOnceNote />
    </div>
  )
}

function EmailInviteForm({ onSubmit, loading }: { onSubmit: (email: string) => Promise<void>; loading: boolean }) {
  const form = useForm<EmailForm>({ resolver: zodResolver(emailFormSchema), defaultValues: { email: '' } })
  const error = form.formState.errors.email?.message
  const submit = form.handleSubmit(async ({ email }) => {
    try {
      await onSubmit(email)
    } catch {
      // shown by the panel
    }
  })
  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-2">
      <label htmlFor="invite-email" className="text-sm font-semibold">
        Their email address
      </label>
      <div className="flex gap-2">
        <input
          id="invite-email"
          type="email"
          autoComplete="off"
          placeholder="friend@example.com"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'invite-email-error' : undefined}
          className="h-11 min-w-0 flex-1 rounded-xl bg-white/90 px-3 text-base text-on-fill outline-none focus:ring-2 focus:ring-lime"
          {...form.register('email')}
        />
        <Button type="submit" variant="lime" loading={loading}>
          Invite
        </Button>
      </div>
      {error && (
        <p id="invite-email-error" className="text-sm font-medium">
          {error}
        </p>
      )}
    </form>
  )
}

/** Owner-only panel for inviting people to an active trip. */
export function InvitePanel({ tripId, tripName }: { tripId: string; tripName: string }) {
  const create = useCreateInvitation(tripId)
  const [mode, setMode] = useState<InvitationKind | null>(null)
  const [created, setCreated] = useState<CreatedInvitation | null>(null)

  const choose = async (kind: InvitationKind) => {
    setMode(kind)
    setCreated(null)
    create.reset()
    if (kind === 'email') return // needs an address first
    try {
      setCreated(await create.mutateAsync({ kind }))
    } catch {
      // shown below
    }
  }

  const inviteByEmail = async (email: string) => {
    setCreated(await create.mutateAsync({ kind: 'email', email }))
  }

  const close = () => {
    setMode(null)
    setCreated(null)
    create.reset()
  }

  return (
    <section className="rounded-card bg-violet p-6 text-on-fill">
      <span className="sticker bg-lime">Bring friends</span>
      <h2 className="mt-3 text-2xl font-extrabold">Invite to {tripName}</h2>
      <p className="mt-1 max-w-sm text-sm opacity-75">
        Share a link, a short code, or invite someone by email. Everyone logs in before joining.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <OptionButton icon={Link2} label="Create link" active={mode === 'link'} loading={create.isPending} onClick={() => void choose('link')} />
        <OptionButton icon={Hash} label="Create code" active={mode === 'code'} loading={create.isPending} onClick={() => void choose('code')} />
        <OptionButton icon={Mail} label="Invite by email" active={mode === 'email'} loading={create.isPending} onClick={() => void choose('email')} />
      </div>

      {mode && (
        <div className="relative mt-5 rounded-3xl bg-white/25 p-4 pr-12">
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute top-3 right-3 grid size-8 place-items-center rounded-full hover:bg-white/30"
          >
            <X className="size-4" aria-hidden />
          </button>
          {create.isPending && mode !== 'email' ? (
            <p className="text-sm">Creating…</p>
          ) : created?.kind === 'code' ? (
            <CodeResult invitation={created} />
          ) : created ? (
            <LinkResult invitation={created} />
          ) : mode === 'email' ? (
            <EmailInviteForm onSubmit={inviteByEmail} loading={create.isPending} />
          ) : null}
          {create.error && (
            <p role="alert" className="mt-2 text-sm font-semibold">
              {getErrorMessage(create.error)}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
