import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { signOut } from '@/features/auth/api'
import { updateDisplayName } from '@/features/profile/api'
import { renderApp, setTestAuth, signedOut } from '@/test/render'

vi.mock('@/features/profile/api', () => ({
  fetchProfile: vi.fn(async (id: string) => ({ id, displayName: 'Anna Larsen' })),
  updateDisplayName: vi.fn(async () => undefined),
}))
// Like the real client: signing out emits SIGNED_OUT, which the auth provider turns into signed_out.
vi.mock('@/features/auth/api', () => ({ signOut: vi.fn(async () => setTestAuth(signedOut)) }))

describe('ProfilePage', () => {
  it('shows the email from the session and updates the display name (trimmed)', async () => {
    renderApp('/profile')
    expect(await screen.findByText('anna@example.com')).toBeInTheDocument()
    const input = await screen.findByDisplayValue('Anna Larsen')
    await userEvent.clear(input)
    await userEvent.type(input, '  Anna L.  ')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(updateDisplayName).toHaveBeenCalledWith('user-1', 'Anna L.')
    expect(await screen.findByText('Saved.')).toBeInTheDocument()
  })

  it('rejects an empty display name without calling the server', async () => {
    vi.mocked(updateDisplayName).mockClear()
    renderApp('/profile')
    const input = await screen.findByDisplayValue('Anna Larsen')
    await userEvent.clear(input)
    await userEvent.type(input, '   ')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a display name.')).toBeInTheDocument()
    expect(updateDisplayName).not.toHaveBeenCalled()
  })

  it('logs out and returns to the login page', async () => {
    const { router } = renderApp('/profile')
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))
    expect(signOut).toHaveBeenCalled()
    expect(await screen.findByRole('heading', { name: 'Log in or sign up' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })
})
