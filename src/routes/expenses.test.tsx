import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as expensesApi from '@/features/expenses/api'
import { AppError } from '@/lib/errors'
import * as fx from '@/lib/fx/frankfurter'
import { MOCK_EXPENSES } from '@/test/fixtures'
import { renderApp } from '@/test/render'

vi.mock('@/features/profile/api', () => ({
  fetchProfile: vi.fn(async (id: string) => ({ id, displayName: 'Anna Larsen' })),
  updateDisplayName: vi.fn(),
}))

vi.mock('@/features/trips/api', async () => {
  const { fixtureTripDetails, fixtureTrips } = await import('@/test/fixtures')
  return {
    fetchTrips: vi.fn(async (userId: string) => fixtureTrips(userId)),
    fetchTripDetails: vi.fn(async (tripId: string) => fixtureTripDetails(tripId)),
  }
})

vi.mock('@/features/expenses/api', async (importOriginal) => {
  const { MOCK_EXPENSES: expenses } = await import('@/test/fixtures')
  const { AppError: Err } = await import('@/lib/errors')
  return {
    ...(await importOriginal<typeof import('@/features/expenses/api')>()),
    createExpense: vi.fn(async () => 'new-id'),
    updateExpense: vi.fn(async () => undefined),
    deleteExpense: vi.fn(async () => undefined),
    fetchExpense: vi.fn(async (_tripId: string, id: string) => {
      const found = expenses.find((e) => e.id === id)
      if (!found) throw new Err('not_found', "This expense doesn't exist or you don't have access to it.")
      return found
    }),
    fetchExpenseHistory: vi.fn(async () => []),
  }
})

vi.mock('@/lib/fx/frankfurter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/fx/frankfurter')>()),
  fetchExchangeRate: vi.fn(),
}))

const plain = (s: string | null | undefined) => (s ?? '').replace(/[   ]/g, ' ')
const NEW = '/trips/t-thailand/expenses/new'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('adding an expense', () => {
  it('in the base currency, split equally: sends only what was entered', async () => {
    const { router } = renderApp(NEW)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Amount'), '100')
    await user.click(screen.getByRole('button', { name: 'Food & Drinks' }))
    await user.type(screen.getByLabelText('Comment (optional)'), ' Dinner ')
    // Jonas doesn't share this one.
    await user.click(screen.getByRole('checkbox', { name: /Jonas Berg/ }))
    expect(plain(screen.getByRole('checkbox', { name: /Anna Larsen/ }).closest('label')?.textContent)).toContain('DKK 33.34')

    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-thailand/expenses'))
    expect(expensesApi.createExpense).toHaveBeenCalledWith('t-thailand', {
      paidBy: 'u-anna',
      amountMinor: 10000n,
      currency: 'DKK',
      exchangeRate: '1.0000000000',
      rateSource: 'same',
      rateDate: null,
      splitMethod: 'equal',
      participants: ['u-anna', 'u-peter', 'u-maria'],
      shares: null,
      category: 'food_drinks',
      comment: 'Dinner',
      expenseDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    })
    expect(fx.fetchExchangeRate).not.toHaveBeenCalled()
  })

  it('in a foreign currency: fetches the rate for the date and previews the converted amount', async () => {
    vi.mocked(fx.fetchExchangeRate).mockResolvedValue({ rate: '0.1950000000', rateDate: '2026-11-29' })
    renderApp(NEW)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Amount'), '450')
    await user.selectOptions(screen.getByLabelText('Currency'), 'THB')
    await user.clear(screen.getByLabelText('Date'))
    await user.type(screen.getByLabelText('Date'), '2026-11-29')

    expect(await screen.findByText('1 THB = 0.195 DKK')).toBeInTheDocument()
    expect(plain(screen.getByText(/Counts as/).textContent)).toBe('Counts as DKK 87.75 in balances')
    expect(fx.fetchExchangeRate).toHaveBeenLastCalledWith('THB', 'DKK', '2026-11-29', expect.any(String), expect.anything())

    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    await waitFor(() =>
      expect(expensesApi.createExpense).toHaveBeenCalledWith(
        't-thailand',
        expect.objectContaining({ amountMinor: 45000n, currency: 'THB', exchangeRate: '0.1950000000', rateSource: 'auto', rateDate: '2026-11-29' }),
      ),
    )
  })

  it('when the rate service fails: explains it and accepts a manual rate', async () => {
    vi.mocked(fx.fetchExchangeRate).mockRejectedValue(
      new fx.RateUnavailableError("Couldn't reach the exchange rate service. Enter the rate yourself."),
    )
    renderApp(NEW)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Amount'), '450')
    await user.selectOptions(screen.getByLabelText('Currency'), 'THB')
    expect(await screen.findByText(/Couldn't reach the exchange rate service/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Exchange rate: 1 THB in DKK'), '0,2')
    expect(plain(screen.getByText(/Counts as/).textContent)).toBe('Counts as DKK 90.00 in balances')

    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    await waitFor(() =>
      expect(expensesApi.createExpense).toHaveBeenCalledWith(
        't-thailand',
        expect.objectContaining({ exchangeRate: '0.2000000000', rateSource: 'manual', rateDate: null }),
      ),
    )
  })

  it('custom split starts from equal shares and must add up before saving', async () => {
    renderApp(NEW)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Amount'), '100')
    await user.click(screen.getByRole('radio', { name: 'Custom amounts' }))
    expect(screen.getByLabelText("Anna Larsen's share")).toHaveValue('25.00')
    expect(screen.getByText('All of it is assigned.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText("Jonas Berg's share"))
    expect(plain(screen.getByText(/left to assign/).textContent)).toBe('DKK 25.00 left to assign')
    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    expect(await screen.findByText('The shares add up to less than the total.')).toBeInTheDocument()
    expect(expensesApi.createExpense).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText("Anna Larsen's share"))
    await user.type(screen.getByLabelText("Anna Larsen's share"), '50')
    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    await waitFor(() =>
      expect(expensesApi.createExpense).toHaveBeenCalledWith(
        't-thailand',
        expect.objectContaining({ splitMethod: 'custom', participants: ['u-anna', 'u-peter', 'u-maria'], shares: [5000n, 2500n, 2500n] }),
      ),
    )
  })

  it('shows field errors only after trying to save', async () => {
    renderApp(NEW)
    const user = userEvent.setup()
    const button = await screen.findByRole('button', { name: 'Add expense' })
    expect(screen.queryByText('Enter an amount.')).not.toBeInTheDocument()
    await user.click(button)
    expect(await screen.findByText('Enter an amount.')).toBeInTheDocument()
    expect(expensesApi.createExpense).not.toHaveBeenCalled()
  })

  it('archived trips show a read-only notice instead of the form', async () => {
    renderApp('/trips/t-prague/expenses/new')
    expect(await screen.findByRole('heading', { name: 'This trip is archived' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Amount')).not.toBeInTheDocument()
  })
})

describe('editing an expense', () => {
  it('keeps the saved rate (no new lookup) and sends the version it was based on', async () => {
    const { router } = renderApp('/trips/t-thailand/expenses/e-dinner/edit')
    const user = userEvent.setup()

    const amount = await screen.findByLabelText('Amount')
    expect(amount).toHaveValue('2000.00')
    expect(screen.getByLabelText('Currency')).toHaveValue('THB')
    expect(screen.getByText('1 THB = 0.195 DKK')).toBeInTheDocument()

    await user.clear(amount)
    await user.type(amount, '2100')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-thailand/expenses/e-dinner'))
    expect(fx.fetchExchangeRate).not.toHaveBeenCalled()
    expect(expensesApi.updateExpense).toHaveBeenCalledWith(
      'e-dinner',
      1,
      expect.objectContaining({ amountMinor: 210000n, exchangeRate: '0.1950000000', rateSource: 'auto', participants: ['u-anna', 'u-peter', 'u-maria'] }),
    )
  })

  it('shows the conflict message when someone else saved first', async () => {
    vi.mocked(expensesApi.updateExpense).mockRejectedValue(
      new AppError('validation', 'This expense was changed by someone else. Reload to see the latest version.'),
    )
    renderApp('/trips/t-thailand/expenses/e-taxi/edit')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('changed by someone else')
  })
})

describe('expense details', () => {
  it('shows the conversion, everyone’s share and the history; deleting asks first', async () => {
    const dinner = MOCK_EXPENSES.find((e) => e.id === 'e-dinner')!
    vi.mocked(expensesApi.fetchExpenseHistory).mockResolvedValue([
      { id: 1, action: 'create', changedBy: 'u-maria', createdAt: '2026-11-21T19:00:00Z', oldValues: null, newValues: null },
      {
        id: 2, action: 'update', changedBy: 'u-anna', createdAt: '2026-11-22T09:30:00Z',
        oldValues: {
          paidBy: 'u-maria', amountMinor: 180000n, currency: 'THB', exchangeRate: '0.1950000000', rateSource: 'auto',
          baseCurrency: 'DKK', baseAmountMinor: 35100n, splitMethod: 'equal', category: 'food_drinks', comment: dinner.comment,
          expenseDate: dinner.expenseDate, splits: dinner.splits,
        },
        newValues: {
          paidBy: 'u-maria', amountMinor: 200000n, currency: 'THB', exchangeRate: '0.1950000000', rateSource: 'auto',
          baseCurrency: 'DKK', baseAmountMinor: 39000n, splitMethod: 'equal', category: 'food_drinks', comment: dinner.comment,
          expenseDate: dinner.expenseDate, splits: dinner.splits,
        },
      },
    ])
    const { router } = renderApp('/trips/t-thailand/expenses/e-dinner')
    const user = userEvent.setup()

    expect(await screen.findByRole('heading', { name: 'Street food night market' })).toBeInTheDocument()
    expect(screen.getByText('1 THB = 0.195 DKK · rate for 21 Nov 2026')).toBeInTheDocument()
    expect(await screen.findByText('Added by Maria Costa')).toBeInTheDocument()
    expect(screen.getByText('Edited by Anna Larsen')).toBeInTheDocument()
    expect(screen.getByText((t) => plain(t) === 'Amount: THB 1,800.00 → THB 2,000.00')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this expense?' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-thailand/expenses'))
    expect(expensesApi.deleteExpense).toHaveBeenCalledWith('e-dinner', 1)
  })

  it('archived trips: no edit or delete buttons', async () => {
    renderApp('/trips/t-prague/expenses/e-beer')
    await screen.findByText(/Paid by/)
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })
})
