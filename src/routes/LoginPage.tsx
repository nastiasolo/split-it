import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, MailCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { sendLoginCode, verifyLoginCode } from '@/features/auth/api'
import { authErrorMessage } from '@/features/auth/errors'
import { rememberRedirect, safeRedirectPath } from '@/features/auth/redirect'
import { codeSchema, emailSchema, type CodeForm, type EmailForm } from '@/features/auth/schema'
import { useAuth } from '@/features/auth/useAuth'

const RESEND_SECONDS = 60

function EmailStep({ next, onSent }: { next: string; onSent: (email: string) => void }) {
  const form = useForm<EmailForm>({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } })
  const [error, setError] = useState<string | null>(null)

  const onSubmit = form.handleSubmit(async ({ email }) => {
    setError(null)
    try {
      rememberRedirect(next)
      await sendLoginCode(email)
      onSent(email)
    } catch (e) {
      setError(authErrorMessage(e))
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-extrabold">Log in or sign up</h2>
        <p className="mt-1 text-sm text-muted">We'll email you a 6-digit code. No password needed.</p>
      </div>
      <Input
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoFocus
        placeholder="you@example.com"
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
      {error && (
        <p role="alert" className="text-sm text-negative">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
        Send code
      </Button>
    </form>
  )
}

function CodeStep({ email, onBack }: { email: string; onBack: () => void }) {
  const form = useForm<CodeForm>({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } })
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  // On success the auth listener updates the session and <LoginPage> redirects.
  const onSubmit = form.handleSubmit(async ({ code }) => {
    setError(null)
    try {
      await verifyLoginCode(email, code)
    } catch (e) {
      setError(authErrorMessage(e))
      form.setValue('code', '')
    }
  })

  const resend = async () => {
    setError(null)
    setNotice(null)
    try {
      await sendLoginCode(email)
      setNotice('A new code is on its way.')
      setCooldown(RESEND_SECONDS)
    } catch (e) {
      setError(authErrorMessage(e))
    }
  }

  const codeField = form.register('code', {
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      const digits = event.target.value.replace(/\D/g, '').slice(0, 6)
      form.setValue('code', digits)
      if (digits.length === 6) void onSubmit()
    },
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <button type="button" onClick={onBack} className="flex items-center gap-1 self-start text-sm text-muted hover:text-text">
        <ArrowLeft className="size-4" aria-hidden /> Use a different email
      </button>
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-lime text-on-fill">
          <MailCheck className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold">Check your email</h2>
          <p className="mt-1 text-sm text-muted">
            We sent a 6-digit code to <span className="font-semibold break-all text-text">{email}</span>. It expires in 10
            minutes.
          </p>
        </div>
      </div>
      <Input
        label="Login code"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={6}
        placeholder="000000"
        className="text-center font-display text-2xl tracking-[0.5em]"
        error={form.formState.errors.code?.message}
        {...codeField}
      />
      {error && (
        <p role="alert" className="text-sm text-negative">
          {error}
        </p>
      )}
      {notice && <p className="text-sm text-positive">{notice}</p>}
      <Button type="submit" size="lg" loading={form.formState.isSubmitting}>
        Log in
      </Button>
      <Button type="button" variant="ghost" disabled={cooldown > 0} onClick={() => void resend()}>
        {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
      </Button>
    </form>
  )
}

export function LoginPage() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const next = safeRedirectPath(params.get('next'))
  const [email, setEmail] = useState<string | null>(null)

  if (auth.status === 'signed_in') return <Navigate to={next} replace />

  return (
    <div className="flex min-h-dvh flex-col overflow-hidden bg-ink text-ink-fg">
      <div className="relative mx-auto w-full max-w-md px-6 pt-12 pb-10">
        <div aria-hidden className="absolute -top-10 -right-16 size-56 rounded-full bg-violet/40 blur-3xl" />
        <div aria-hidden className="absolute top-32 -left-20 size-48 rounded-full bg-lime/20 blur-3xl" />
        <p className="relative flex items-center gap-1 font-display text-2xl font-extrabold">
          split<span className="sticker bg-lime text-base">it</span>
        </p>
        <h1 className="relative mt-10 text-5xl leading-[0.95] font-extrabold">
          Split trips,
          <br />
          <span className="text-lime">not friendships.</span>
        </h1>
        <p className="relative mt-4 text-ink-muted">Track shared travel costs in any currency and see who owes whom.</p>
      </div>
      <div className="flex-1 rounded-t-[2rem] bg-bg text-text">
        <div className="mx-auto w-full max-w-md px-6 pt-8 pb-12">
          {email ? (
            <CodeStep email={email} onBack={() => setEmail(null)} />
          ) : (
            <EmailStep next={next} onSent={setEmail} />
          )}
        </div>
      </div>
    </div>
  )
}
