import { describe, expect, it } from 'vitest'
import { MOCK_EXPENSES, MOCK_MEMBERS } from '@/test/fixtures'
import {
  buildExpenseDraft,
  customSharesTotal,
  equalSharesAsInputs,
  expenseToValues,
  minorToInput,
  newExpenseValues,
  type DraftContext,
  type ExpenseFormValues,
} from './form'

const members = MOCK_MEMBERS['t-thailand'] ?? []
const ctx: DraftContext = { members, baseCurrency: 'DKK', autoRate: { status: 'not_needed' } }
const base = (patch: Partial<ExpenseFormValues> = {}): ExpenseFormValues => ({
  ...newExpenseValues(members, 'u-anna', 'DKK', '2026-12-01'),
  amount: '100',
  ...patch,
})

describe('newExpenseValues', () => {
  it('defaults to the base currency, today, me as payer and everyone sharing equally', () => {
    const v = newExpenseValues(members, 'u-peter', 'DKK', '2026-12-01')
    expect(v).toMatchObject({ currency: 'DKK', expenseDate: '2026-12-01', paidBy: 'u-peter', splitMethod: 'equal' })
    expect(v.participants).toEqual(['u-anna', 'u-peter', 'u-maria', 'u-jonas'])
  })
})

describe('buildExpenseDraft', () => {
  it('equal split in the base currency: rate 1, shares by the same rules as the server', () => {
    const draft = buildExpenseDraft(base({ amount: '100.00', participants: ['u-maria', 'u-anna', 'u-peter'] }), ctx)
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    expect(draft.input).toMatchObject({
      amountMinor: 10000n, currency: 'DKK', exchangeRate: '1.0000000000', rateSource: 'same', rateDate: null,
      splitMethod: 'equal', shares: null, category: null, comment: null,
    })
    // Member order, not click order, so the payload is stable.
    expect(draft.input.participants).toEqual(['u-anna', 'u-peter', 'u-maria'])
    expect(draft.preview.splits.map((s) => [s.userId, s.shareMinor])).toEqual([
      ['u-anna', 3334n], ['u-peter', 3333n], ['u-maria', 3333n],
    ])
  })

  it('foreign currency uses the automatic rate and its date', () => {
    const draft = buildExpenseDraft(base({ amount: '450', currency: 'THB' }), {
      ...ctx,
      autoRate: { status: 'ready', rate: '0.1950000000', rateDate: '2026-11-29' },
    })
    expect(draft.ok && draft.input).toMatchObject({ exchangeRate: '0.1950000000', rateSource: 'auto', rateDate: '2026-11-29' })
    expect(draft.ok && draft.preview.baseAmountMinor).toBe(8775n)
  })

  it('a manual rate is normalised and wins over the automatic one', () => {
    const draft = buildExpenseDraft(base({ amount: '450', currency: 'THB', rateMode: 'manual', manualRate: '0,2' }), {
      ...ctx,
      autoRate: { status: 'ready', rate: '0.1950000000', rateDate: '2026-11-29' },
    })
    expect(draft.ok && draft.input).toMatchObject({ exchangeRate: '0.2000000000', rateSource: 'manual', rateDate: null })
  })

  it('cannot be saved while the automatic rate is loading or failed', () => {
    const loading = buildExpenseDraft(base({ currency: 'THB' }), { ...ctx, autoRate: { status: 'loading' } })
    expect(!loading.ok && loading.errors.rate).toBe('Waiting for the exchange rate…')
    const failed = buildExpenseDraft(base({ currency: 'THB' }), { ...ctx, autoRate: { status: 'error', message: 'Offline' } })
    expect(!failed.ok && failed.errors.rate).toBe('Offline')
  })

  it('custom split: blank or zero shares leave people out; shares must add up', () => {
    const ok = buildExpenseDraft(
      base({ amount: '100', splitMethod: 'custom', customShares: { 'u-anna': '70', 'u-jonas': '30,00', 'u-peter': '0', 'u-maria': ' ' } }),
      ctx,
    )
    expect(ok.ok && ok.input).toMatchObject({ participants: ['u-anna', 'u-jonas'], shares: [7000n, 3000n], splitMethod: 'custom' })

    const short = buildExpenseDraft(base({ amount: '100', splitMethod: 'custom', customShares: { 'u-anna': '70' } }), ctx)
    expect(!short.ok && short.errors.split).toBe('The shares add up to less than the total.')
    const over = buildExpenseDraft(base({ amount: '100', splitMethod: 'custom', customShares: { 'u-anna': '100.01' } }), ctx)
    expect(!over.ok && over.errors.split).toBe('The shares add up to more than the total.')
    const bad = buildExpenseDraft(base({ amount: '100', splitMethod: 'custom', customShares: { 'u-anna': '1.234' } }), ctx)
    expect(!bad.ok && bad.errors.customShares).toEqual({ 'u-anna': 'Use at most 2 decimal places.' })
  })

  it.each([
    [{ amount: '' }, 'amount', 'Enter an amount.'],
    [{ amount: '0' }, 'amount', 'The amount must be greater than 0.'],
    [{ amount: '1,500.00' }, 'amount', 'Enter a valid amount, e.g. 125.50'],
    [{ amount: '12.5', currency: 'JPY', rateMode: 'manual' as const, manualRate: '0.045' }, 'amount', 'This currency has no decimal places.'],
    [{ paidBy: 'u-stranger' }, 'paidBy', 'Choose who paid.'],
    [{ participants: [] }, 'split', 'Choose at least one person to share the expense.'],
    [{ comment: 'x'.repeat(501) }, 'comment', 'Use at most 500 characters.'],
    [{ currency: 'THB', rateMode: 'manual' as const, manualRate: '0' }, 'rate', 'The exchange rate must be greater than 0.'],
  ])('reports %j as a %s error', (patch, field, message) => {
    const draft = buildExpenseDraft(base(patch), ctx)
    expect(draft.ok).toBe(false)
    expect(!draft.ok && draft.errors[field as keyof typeof draft.errors]).toBe(message)
  })

  it('rejects amounts that convert to nothing in the base currency', () => {
    const draft = buildExpenseDraft(base({ amount: '0.01', currency: 'THB', rateMode: 'manual', manualRate: '0.0001' }), ctx)
    expect(!draft.ok && draft.errors.amount).toBe('This amount is too small to convert to the base currency.')
  })
})

describe('editing helpers', () => {
  it('round-trips a stored expense into form values and back to the same payload', () => {
    const expense = MOCK_EXPENSES.find((e) => e.splitMethod === 'custom') ?? MOCK_EXPENSES[0]!
    const values = expenseToValues(expense)
    const draft = buildExpenseDraft(values, {
      ...ctx,
      autoRate: expense.rateSource === 'auto' ? { status: 'ready', rate: expense.exchangeRate, rateDate: expense.expenseDate } : { status: 'not_needed' },
    })
    expect(draft.ok).toBe(true)
    if (!draft.ok) return
    expect(draft.preview.baseAmountMinor).toBe(expense.baseAmountMinor)
    expect(draft.preview.splits).toEqual(expect.arrayContaining(expense.splits.filter((s) => s.shareMinor > 0n)))
  })

  it('formats minor units for inputs without thousands separators', () => {
    expect(minorToInput(150000n, 2)).toBe('1500.00')
    expect(minorToInput(5n, 2)).toBe('0.05')
    expect(minorToInput(1234n, 3)).toBe('1.234')
    expect(minorToInput(3000n, 0)).toBe('3000')
  })

  it('prefills custom shares from an equal split, and totals typed shares', () => {
    const values = base({ amount: '100', participants: ['u-anna', 'u-peter', 'u-maria'] })
    const shares = equalSharesAsInputs(values, members)
    expect(shares).toEqual({ 'u-anna': '33.34', 'u-peter': '33.33', 'u-maria': '33.33' })
    expect(customSharesTotal({ ...values, customShares: { ...shares, 'u-jonas': 'oops' } })).toBe(10000n)
  })
})
