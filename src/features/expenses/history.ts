/**
 * Human-readable summaries of an expense's change history.
 */
import { getMinorUnits } from '@/lib/currencies'
import { formatDate, formatMoney as formatMoneyWithUnits } from '@/lib/format'
import { formatRate } from '@/lib/money'
import { CATEGORY_META } from './categories'
import type { ExpenseSnapshot } from './api'

const formatMoney = (minor: bigint, currency: string) => formatMoneyWithUnits(minor, currency, getMinorUnits(currency))

const categoryLabel = (c: string | null) =>
  c && c in CATEGORY_META ? CATEGORY_META[c as keyof typeof CATEGORY_META].label : 'None'

/** One line per changed field, e.g. "Amount: THB 450.00 → THB 1,000.00". */
export function describeChanges(
  before: ExpenseSnapshot,
  after: ExpenseSnapshot,
  nameOf: (userId: string) => string,
): string[] {
  const lines: string[] = []
  if (before.amountMinor !== after.amountMinor || before.currency !== after.currency) {
    lines.push(`Amount: ${formatMoney(before.amountMinor, before.currency)} → ${formatMoney(after.amountMinor, after.currency)}`)
  }
  if (before.exchangeRate !== after.exchangeRate && after.currency !== after.baseCurrency) {
    lines.push(`Exchange rate: ${formatRate(before.exchangeRate)} → ${formatRate(after.exchangeRate)}`)
  }
  if (before.baseAmountMinor !== after.baseAmountMinor && (before.currency !== before.baseCurrency || after.currency !== after.baseCurrency)) {
    lines.push(`In ${after.baseCurrency}: ${formatMoney(before.baseAmountMinor, before.baseCurrency)} → ${formatMoney(after.baseAmountMinor, after.baseCurrency)}`)
  }
  if (before.paidBy !== after.paidBy) lines.push(`Paid by: ${nameOf(before.paidBy)} → ${nameOf(after.paidBy)}`)
  if (before.expenseDate !== after.expenseDate) {
    lines.push(`Date: ${formatDate(before.expenseDate)} → ${formatDate(after.expenseDate)}`)
  }
  if (before.category !== after.category) {
    lines.push(`Category: ${categoryLabel(before.category)} → ${categoryLabel(after.category)}`)
  }
  if ((before.comment ?? '') !== (after.comment ?? '')) {
    lines.push(after.comment ? `Comment: “${after.comment}”` : 'Comment removed')
  }
  const people = (s: ExpenseSnapshot) => s.splits.filter((x) => x.shareMinor > 0n).map((x) => x.userId).sort()
  const shares = (s: ExpenseSnapshot) => s.splits.map((x) => `${x.userId}:${x.shareMinor}`).sort().join(',')
  if (people(before).join() !== people(after).join()) {
    const added = people(after).filter((id) => !people(before).includes(id))
    const removed = people(before).filter((id) => !people(after).includes(id))
    if (added.length) lines.push(`Added to the split: ${added.map(nameOf).join(', ')}`)
    if (removed.length) lines.push(`Removed from the split: ${removed.map(nameOf).join(', ')}`)
  } else if (before.splitMethod !== after.splitMethod) {
    lines.push(after.splitMethod === 'equal' ? 'Now split equally' : 'Now split by custom amounts')
  } else if (shares(before) !== shares(after) && before.amountMinor === after.amountMinor) {
    lines.push('Shares changed')
  }
  return lines.length > 0 ? lines : ['No visible changes']
}
