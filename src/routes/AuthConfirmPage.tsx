import { Loader2, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { buttonClasses } from '@/components/ui/button-classes'
import { EmptyState } from '@/components/ui/EmptyState'
import { verifyLoginLink } from '@/features/auth/api'
import { authErrorMessage } from '@/features/auth/errors'
import { takeRememberedRedirect } from '@/features/auth/redirect'

/** Target of the login link in the email: /auth/confirm?token_hash=…&type=email */
export function AuthConfirmPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const tokenHash = params.get('token_hash')
  const isValidLink = Boolean(tokenHash) && params.get('type') === 'email'
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const started = useRef(false) // a token works once; don't verify twice in StrictMode

  useEffect(() => {
    if (!tokenHash || !isValidLink || started.current) return
    started.current = true
    verifyLoginLink(tokenHash)
      .then(() => navigate(takeRememberedRedirect(), { replace: true }))
      .catch((e: unknown) => setVerifyError(authErrorMessage(e)))
  }, [tokenHash, isValidLink, navigate])

  const error = isValidLink ? verifyError : 'This login link is incomplete. Request a new code.'

  return (
    <div className="mx-auto grid min-h-dvh max-w-md place-items-center px-6">
      {error ? (
        <EmptyState
          icon={TriangleAlert}
          title="Couldn't log you in"
          description={error}
          action={
            <Link to="/login" className={buttonClasses('primary')}>
              Back to login
            </Link>
          }
        />
      ) : (
        <p className="flex items-center gap-2 text-muted" aria-busy="true">
          <Loader2 className="size-5 animate-spin" aria-hidden /> Logging you in…
        </p>
      )}
    </div>
  )
}
