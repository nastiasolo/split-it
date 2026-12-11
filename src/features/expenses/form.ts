/**
 * Expense form logic, kept free of React so it can be tested exhaustively.
 *
 * buildExpenseDraft() turns what's typed into either field errors, or the exact values to
 * send to the server plus a preview (converted amount, everyone's share). The preview uses
 * the same calculation as the database, so what people see is what gets stored.
 */
import { getCurrency } from '@/lib/currencies'
import { allocate, calculateExpense, MoneyError, parseAmount, parseRate, type ExpenseCalculation } from '@/lib/money'
import type { Expense, ExpenseCategory, SplitMethod, TripMember } from '@/types/domain'
import type { ExpenseInput } from './api'

export type RateMode = 'auto' | 'manual'

export interface ExpenseFormValues {
  amount: string
  currency: string
  paidBy: string
  expenseDate: string
  category: ExpenseCategory | ''
  comment: string
  splitMethod: SplitMethod
  /** Equal split: who shares it. */
  participants: string[]
  /** Custom split: typed share per member (blank = 0). */
  customShares: Record<string, string>
  rateMode: RateMode
  manualRate: string
}

export type ExpenseField = 'amount' | 'currency' | 'paidBy' | 'expenseDate' | 'comment' | 'split' | 'rate'
export type ExpenseFormErrors = Partial<Record<ExpenseField, string>> & { customShares?: Record<string, string> }

/** The automatic rate currently known for the chosen currency and date. */
export type AutoRate =
  | { status: 'not_needed' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; rate: string; rateDate: string }

export interface DraftContext {
  members: TripMember[]
  baseCurrency: string
  autoRate: AutoRate
}

export type ExpenseDraft =
  | { ok: true; input: ExpenseInput; preview: ExpenseCalculation }
  | { ok: false; errors: ExpenseFormErrors }

export const MAX_COMMENT_LENGTH = 500

export function newExpenseValues(members: TripMember[], currentUserId: string, baseCurrency: string, today: string): ExpenseFormValues {
  return {
    amount: '',
    currency: baseCurrency,
    paidBy: members.some((m) => m.userId === currentUserId) ? currentUserId : (members[0]?.userId ?? ''),
    expenseDate: today,
    category: '',
    comment: '',
    splitMethod: 'equal',
    participants: members.map((m) => m.userId),
    customShares: {},
    rateMode: 'auto',
    manualRate: '',
  }
}

/** Minor units → plain decimal string for an input ("150000", 2 → "1500.00"). */
export function minorToInput(minor: bigint, minorUnits: number): string {
  if (minorUnits === 0) return minor.toString()
  const text = minor.toString().padStart(minorUnits + 1, '0')
  return `${text.slice(0, -minorUnits)}.${text.slice(-minorUnits)}`
}

export function expenseToValues(expense: Expense): ExpenseFormValues {
  const units = getCurrency(expense.currency).minorUnits
  return {
    amount: minorToInput(expense.amountMinor, units),
    currency: expense.currency,
    paidBy: expense.paidBy,
    expenseDate: expense.expenseDate,
    category: expense.category ?? '',
    comment: expense.comment ?? '',
    splitMethod: expense.splitMethod,
    participants: expense.splits.map((s) => s.userId),
    customShares:
      expense.splitMethod === 'custom'
        ? Object.fromEntries(expense.splits.map((s) => [s.userId, minorToInput(s.shareMinor, units)]))
        : {},
    rateMode: expense.rateSource === 'manual' ? 'manual' : 'auto',
    manualRate: expense.rateSource === 'manual' ? expense.exchangeRate.replace(/\.?0+$/, '') : '',
  }
}

/**
 * Prefills custom shares from an equal split of the current amount, so switching to
 * "custom" starts from sensible numbers instead of zeros.
 */
export function equalSharesAsInputs(values: ExpenseFormValues, members: TripMember[]): Record<string, string> {
  const units = getCurrency(values.currency).minorUnits
  const amount = parseAmount(values.amount, units)
  const ids = values.participants.length > 0 ? values.participants : members.map((m) => m.userId)
  if (!amount.ok || amount.value <= 0n || ids.length === 0) return {}
  return Object.fromEntries(
    allocate(
      amount.value,
      ids.map((id) => ({ key: id, weight: 1n })),
    ).map((a) => [a.key, minorToInput(a.amount, units)]),
  )
}

/** Sum of typed custom shares (invalid entries count as 0), for the "left to assign" hint. */
export function customSharesTotal(values: ExpenseFormValues): bigint {
  const units = getCurrency(values.currency).minorUnits
  return Object.values(values.customShares).reduce((sum, text) => {
    if (text.trim() === '') return sum
    const parsed = parseAmount(text, units)
    return parsed.ok ? sum + parsed.value : sum
  }, 0n)
}

export function buildExpenseDraft(values: ExpenseFormValues, ctx: DraftContext): ExpenseDraft {
  const errors: ExpenseFormErrors = {}
  const memberIds = new Set(ctx.members.map((m) => m.userId))

  // Currency and amount
  let units = 0
  try {
    units = getCurrency(values.currency).minorUnits
  } catch {
    errors.currency = 'Choose a currency.'
  }
  let amountMinor = 0n
  if (!errors.currency) {
    const amount = parseAmount(values.amount, units)
    if (!amount.ok) errors.amount = amount.error
    else if (amount.value <= 0n) errors.amount = 'The amount must be greater than 0.'
    else amountMinor = amount.value
  }

  if (!memberIds.has(values.paidBy)) errors.paidBy = 'Choose who paid.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.expenseDate)) errors.expenseDate = 'Choose a date.'
  const comment = values.comment.trim()
  if (comment.length > MAX_COMMENT_LENGTH) errors.comment = `Use at most ${MAX_COMMENT_LENGTH} characters.`

  // Exchange rate
  const sameCurrency = values.currency === ctx.baseCurrency
  let rate = '1'
  let rateSource: ExpenseInput['rateSource'] = 'same'
  let rateDate: string | null = null
  if (!sameCurrency && !errors.currency) {
    if (values.rateMode === 'manual') {
      const parsed = parseRate(values.manualRate)
      if (!parsed.ok) errors.rate = parsed.error
      else {
        rate = parsed.value.normalized
        rateSource = 'manual'
      }
    } else if (ctx.autoRate.status === 'ready') {
      rate = ctx.autoRate.rate
      rateSource = 'auto'
      rateDate = ctx.autoRate.rateDate
    } else {
      errors.rate =
        ctx.autoRate.status === 'error' ? ctx.autoRate.message : 'Waiting for the exchange rate…'
    }
  }

  // Split
  let participants: string[] = []
  let shares: bigint[] | null = null
  if (values.splitMethod === 'equal') {
    participants = ctx.members.map((m) => m.userId).filter((id) => values.participants.includes(id))
    if (participants.length === 0) errors.split = 'Choose at least one person to share the expense.'
  } else {
    const shareErrors: Record<string, string> = {}
    const entered: { userId: string; share: bigint }[] = []
    for (const m of ctx.members) {
      const text = values.customShares[m.userId] ?? ''
      if (text.trim() === '') continue
      const parsed = parseAmount(text, units)
      if (!parsed.ok) shareErrors[m.userId] = parsed.error
      else if (parsed.value > 0n) entered.push({ userId: m.userId, share: parsed.value })
    }
    if (Object.keys(shareErrors).length > 0) errors.customShares = shareErrors
    else if (entered.length === 0) errors.split = 'Enter at least one share.'
    else if (amountMinor > 0n) {
      const sum = entered.reduce((s, e) => s + e.share, 0n)
      if (sum !== amountMinor) {
        errors.split = sum < amountMinor ? 'The shares add up to less than the total.' : 'The shares add up to more than the total.'
      }
    }
    // People with 0 aren't part of the expense, so they're left out (and stay removable).
    participants = entered.map((e) => e.userId)
    shares = entered.map((e) => e.share)
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  try {
    const preview = calculateExpense({
      amountMinor,
      currency: getCurrency(values.currency),
      baseCurrency: getCurrency(ctx.baseCurrency),
      rate,
      split:
        values.splitMethod === 'equal'
          ? { method: 'equal', participantIds: participants }
          : { method: 'custom', shares: participants.map((userId, i) => ({ userId, shareMinor: shares?.[i] ?? 0n })) },
    })
    return {
      ok: true,
      preview,
      input: {
        paidBy: values.paidBy,
        amountMinor,
        currency: values.currency,
        exchangeRate: preview.exchangeRate,
        rateSource,
        rateDate,
        splitMethod: values.splitMethod,
        participants,
        shares,
        category: values.category === '' ? null : values.category,
        comment: comment === '' ? null : comment,
        expenseDate: values.expenseDate,
      },
    }
  } catch (error) {
    if (error instanceof MoneyError) return { ok: false, errors: { amount: error.message } }
    throw error
  }
}
