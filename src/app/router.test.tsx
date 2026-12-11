import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from './router'
import { ThemeProvider } from './theme/ThemeProvider'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <ThemeProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return router
}

const plain = (s: string | null) => (s ?? '').replace(/[\u00a0\u2009\u202f]/g, ' ')

describe('app screens (mock data)', () => {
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
    expect(router.state.location.pathname).toBe('/trips/t-thailand/balances')
    expect(await screen.findByRole('heading', { name: 'Suggested transfers' })).toBeInTheDocument()
  })

  it('balances page shows who owes and who gets back', async () => {
    renderAt('/trips/t-thailand/balances')
    await screen.findByRole('heading', { name: 'Who owes what' })
    expect(screen.getAllByText('Owes')).toHaveLength(2)
    expect(screen.getByText('You get back')).toBeInTheDocument()
    expect(plain(screen.getByText('+DKK 2,176.31', { normalizer: plain }).textContent)).toBe('+DKK 2,176.31')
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

  it('shows a not-found page for unknown URLs', () => {
    renderAt('/nope')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('switches theme from the profile page and persists it', async () => {
    renderAt('/profile')
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('split-it:theme')).toBe('dark')
  })
})
