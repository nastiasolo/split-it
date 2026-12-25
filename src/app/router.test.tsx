import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp, signedOut } from '@/test/render'

vi.mock('@/features/profile/api', () => ({
  fetchProfile: vi.fn(async (id: string) => ({ id, displayName: 'Anna Larsen' })),
  updateDisplayName: vi.fn(async () => undefined),
}))

// Screens read trips through the API module; here it serves the test fixtures instead of Supabase.
vi.mock('@/features/trips/api', async () => {
  const { fixtureTripDetails, fixtureTrips } = await import('@/test/fixtures')
  return {
    fetchTrips: vi.fn(async () => fixtureTrips()),
    fetchTripDetails: vi.fn(async (tripId: string) => fixtureTripDetails(tripId)),
  }
})

vi.mock('@/features/wishlist/api', () => ({ fetchIdeas: vi.fn(async () => []) }))

vi.mock('@/features/invitations/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/invitations/api')>()),
  fetchMyInvitations: vi.fn(async () => []),
}))

const renderAt = (path: string) => renderApp(path).router

const plain = (s: string | null) => (s ?? '').replace(/[\u00a0\u2009\u202f]/g, ' ')

describe('app screens (fixture data)', () => {
  it('dashboard lists active and archived trips', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { name: 'Italy Summer Trip' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Archived' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Prague Weekend' })).toBeInTheDocument()
  })

  it('trip overview shows the total and the floating nav switches tabs', async () => {
    const router = renderAt('/trips/t-thailand')
    expect(await screen.findByRole('heading', { level: 1, name: 'Thailand Winter' })).toBeInTheDocument()
    expect(plain(screen.getByText('Total expenses').nextElementSibling?.textContent ?? null)).toBe('DKK7,622.75')

    const nav = screen.getByRole('navigation', { name: 'Trip sections' })
    await userEvent.click(within(nav).getByRole('link', { name: 'Balances' }))
    // Pages are lazy-loaded, so navigation completes once the page's code has arrived.
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-thailand/balances'))
    expect(await screen.findByRole('heading', { name: 'Suggested transfers' })).toBeInTheDocument()
  })

  it('balances page shows who owes and who gets back', async () => {
    renderAt('/trips/t-thailand/balances')
    await screen.findByRole('heading', { name: 'Who owes what' })
    expect(screen.getAllByText('Owes')).toHaveLength(2)
    expect(screen.getAllByText('You get back')).toHaveLength(2) // headline + Anna's own row
    expect(plain(screen.getByText('+DKK 2,176.31', { normalizer: plain }).textContent)).toBe('+DKK 2,176.31')
  })

  it('balances: copies a plain-text settle-up summary', async () => {
    const user = userEvent.setup() // provides a clipboard stub
    renderAt('/trips/t-thailand/balances')
    await user.click(await screen.findByRole('button', { name: 'Copy summary' }))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
    const text = await navigator.clipboard.readText()
    expect(text).toContain('Thailand Winter — balances')
    expect(text).toContain('• Maria Costa → Anna Larsen: DKK 1,684.69')
  })

  it('expense filters are stored in the URL', async () => {
    const router = renderAt('/trips/t-thailand/expenses')
    await userEvent.click(await screen.findByRole('button', { name: 'Transport' }))
    expect(router.state.location.search).toBe('?category=transport')
    expect(screen.getByText('Flights Bangkok → Krabi')).toBeInTheDocument()
    expect(screen.queryByText('Thai massage')).not.toBeInTheDocument()
  })

  it('archived trips are read-only: no add button, notice shown', async () => {
    renderAt('/trips/t-prague')
    expect(await screen.findByText('This trip is archived.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Add expense' })).not.toBeInTheDocument()
  })

  it('unknown trips show an error without revealing whether they exist', async () => {
    renderAt('/trips/t-secret')
    expect(await screen.findByText("This trip doesn't exist or you don't have access to it.")).toBeInTheDocument()
  })

  it('shows a not-found page for unknown URLs', async () => {
    renderAt('/nope')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('switches theme from the profile page and persists it', async () => {
    renderAt('/profile')
    await userEvent.click(await screen.findByRole('radio', { name: 'Dark' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('split-it:theme')).toBe('dark')
  })
})

describe('route protection', () => {
  it('sends signed-out visitors to login, remembering where they were going', async () => {
    const { router } = renderApp('/trips/t-thailand/balances?x=1', signedOut)
    expect(await screen.findByRole('heading', { name: 'Log in or sign up' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/trips/t-thailand/balances?x=1')}`)
  })

  it('signed-in users visiting /login go to the requested page', async () => {
    const { router } = renderApp('/login?next=%2Fprofile')
    await screen.findByRole('heading', { name: 'Anna Larsen' })
    expect(router.state.location.pathname).toBe('/profile')
  })

  it('the header greets the real signed-in user', async () => {
    renderApp('/')
    expect(await screen.findByText('Hi, Anna 👋')).toBeInTheDocument()
  })
})
