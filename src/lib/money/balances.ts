import type { Expense, MemberBalance } from '@/types/domain'

type BalanceExpense = Pick<Expense, 'paidBy' | 'baseAmountMinor' | 'splits'>

/**
 * Net balance per person, in base currency minor units:
 *   net = Σ base amounts they paid − Σ base shares they owe
 * Positive → should receive money. Negative → owes money.
 *
 * `expenses` must already exclude deleted ones. People who appear in expenses but
 * are no longer in `memberIds` are still included, so the total stays zero.
 */
export function computeBalances(memberIds: string[], expenses: BalanceExpense[]): MemberBalance[] {
  const paid = new Map<string, bigint>()
  const owed = new Map<string, bigint>()
  const add = (map: Map<string, bigint>, id: string, value: bigint) => map.set(id, (map.get(id) ?? 0n) + value)

  for (const e of expenses) {
    add(paid, e.paidBy, e.baseAmountMinor)
    for (const s of e.splits) add(owed, s.userId, s.baseShareMinor)
  }

  const known = new Set(memberIds)
  const extras = [...new Set([...paid.keys(), ...owed.keys()])].filter((id) => !known.has(id)).sort()

  return [...memberIds, ...extras].map((userId) => {
    const paidMinor = paid.get(userId) ?? 0n
    const owedMinor = owed.get(userId) ?? 0n
    return { userId, paidMinor, owedMinor, netMinor: paidMinor - owedMinor }
  })
}
