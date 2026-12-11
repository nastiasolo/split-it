import { AuthApiError } from '@supabase/supabase-js'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendLoginCode, verifyLoginCode } from '@/features/auth/api'
import { renderApp, signedOut } from '@/test/render'

vi.mock('@/features/auth/api', () => ({
  sendLoginCode: vi.fn(async () => undefined),
  verifyLoginCode: vi.fn(async () => undefined),
  verifyLoginLink: vi.fn(async () => undefined),
  signOut: vi.fn(async () => undefined),
}))

describe('LoginPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('validates the email before sending', async () => {
    renderApp('/login', signedOut)
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
    expect(await screen.findByText('Please enter a valid email address.')).toBeInTheDocument()
    expect(sendLoginCode).not.toHaveBeenCalled()
  })

  it('sends a code (normalised email), then verifies the 6 digits automatically', async () => {
    renderApp('/login', signedOut)
    await userEvent.type(screen.getByLabelText('Email'), '  Anna@Example.COM ')
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
    expect(sendLoginCode).toHaveBeenCalledWith('anna@example.com')

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Resend code in \d+s/ })).toBeDisabled()

    await userEvent.type(screen.getByLabelText('Login code'), '12a34 56')
    await waitFor(() => expect(verifyLoginCode).toHaveBeenCalledWith('anna@example.com', '123456'))
  })

  it('shows a friendly message for a wrong or expired code', async () => {
    vi.mocked(verifyLoginCode).mockRejectedValueOnce(new AuthApiError('Token has expired or is invalid', 403, 'otp_expired'))
    renderApp('/login', signedOut)
    await userEvent.type(screen.getByLabelText('Email'), 'anna@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
    await userEvent.type(await screen.findByLabelText('Login code'), '000000')
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is wrong or has expired.')
  })

  it('explains rate limiting', async () => {
    vi.mocked(sendLoginCode).mockRejectedValueOnce(new AuthApiError('rate limit', 429, 'over_email_send_rate_limit'))
    renderApp('/login', signedOut)
    await userEvent.type(screen.getByLabelText('Email'), 'anna@example.com')
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts.')
  })
})
