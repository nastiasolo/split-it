import type { MemberBalance, Transfer } from '@/types/domain'
import { MoneyError } from './errors'

interface Party {
  userId: string
  amount: bigint
}

/** Largest amount first; ties by user id, so results are deterministic. */
function pickLargest(parties: Party[]): Party | undefined {
  let best: Party | undefined
  for (const p of parties) {
    if (!best || p.amount > best.amount || (p.amount === best.amount && p.userId < best.userId)) best = p
  }
  return best
}

/**
 * Suggests transfers that settle all balances (greedy matching):
 * repeatedly the largest debtor pays the largest creditor min(debt, credit).
 *
 * Guarantees: totals are preserved exactly (integer maths), at most n−1 transfers
 * for n people with non-zero balances, nobody both pays and receives, and the
 * same input always gives the same output. Finding the absolute minimum number
 * of transfers is NP-hard; for groups of friends greedy is optimal or very close.
 */
export function simplifyDebts(balances: Array<Pick<MemberBalance, 'userId' | 'netMinor'>>): Transfer[] {
  const total = balances.reduce((sum, b) => sum + b.netMinor, 0n)
  if (total !== 0n) throw new MoneyError('Balances do not add up to zero.')

  const creditors: Party[] = balances.filter((b) => b.netMinor > 0n).map((b) => ({ userId: b.userId, amount: b.netMinor }))
  const debtors: Party[] = balances.filter((b) => b.netMinor < 0n).map((b) => ({ userId: b.userId, amount: -b.netMinor }))
  const transfers: Transfer[] = []

  for (;;) {
    const debtor = pickLargest(debtors)
    const creditor = pickLargest(creditors)
    if (!debtor || !creditor) break

    const amount = debtor.amount < creditor.amount ? debtor.amount : creditor.amount
    transfers.push({ fromUserId: debtor.userId, toUserId: creditor.userId, amountMinor: amount })
    debtor.amount -= amount
    creditor.amount -= amount
    if (debtor.amount === 0n) debtors.splice(debtors.indexOf(debtor), 1)
    if (creditor.amount === 0n) creditors.splice(creditors.indexOf(creditor), 1)
  }

  return transfers
}
