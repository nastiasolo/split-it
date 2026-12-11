import { describe, expect, it } from 'vitest'
import { computeBalances } from './balances'
import { calculateExpense } from './split'

const DKK = { code: 'DKK', minorUnits: 2 }
const THB = { code: 'THB', minorUnits: 2 }
const EUR = { code: 'EUR', minorUnits: 2 }

function expense(paidBy: string, amountMinor: bigint, participantIds: string[], currency = DKK, rate = '1') {
  const r = calculateExpense({
    amountMinor,
    currency,
    baseCurrency: DKK,
    rate,
    split: { method: 'equal', participantIds },
  })
  return { paidBy, baseAmountMinor: r.baseAmountMinor, splits: r.splits }
}

const nets = (b: ReturnType<typeof computeBalances>) => Object.fromEntries(b.map((x) => [x.userId, x.netMinor]))
const everyone = ['anna', 'peter', 'maria']

describe('computeBalances', () => {
  it('8. positive and negative balances (spec scenario)', () => {
    // Anna paid 1,200, Peter 300, Maria 0; 1,500 total split equally → 500 each.
    // net = paid − share: Anna +700, Peter −200, Maria −500.
    // (The spec text says "Peter receives 200, Maria owes 900" — that doesn't follow
    // from these payments; Peter paid less than his share, so he owes.)
    const b = computeBalances(everyone, [expense('anna', 120000n, everyone), expense('peter', 30000n, everyone)])
    expect(nets(b)).toEqual({ anna: 70000n, peter: -20000n, maria: -50000n })
    expect(b.reduce((s, x) => s + x.netMinor, 0n)).toBe(0n)
    expect(b.find((x) => x.userId === 'anna')).toMatchObject({ paidMinor: 120000n, owedMinor: 50000n })
    expect(b.find((x) => x.userId === 'maria')).toMatchObject({ paidMinor: 0n, owedMinor: 50000n })
  })

  it('5. multiple currencies, all in base currency, summing to zero', () => {
    const expenses = [
      expense('anna', 1500000n, everyone, THB, '0.195'), // hotel 15,000 THB → 2,925.00
      expense('peter', 30000n, everyone, EUR, '7.46'), // flights 300 EUR → 2,238.00
      expense('maria', 50000n, everyone), // taxi 500 DKK
    ]
    const b = computeBalances(everyone, expenses)
    // Total 5,663.00 → 1,887.67 / 1,887.67 / 1,887.66 (leftover øre to first ids: anna, maria)
    expect(nets(b)).toEqual({ anna: 292500n - 188767n, peter: 223800n - 188766n, maria: 50000n - 188767n })
    expect(b.reduce((s, x) => s + x.netMinor, 0n)).toBe(0n)
  })

  it('10. editing an expense recalculates balances from the edited record', () => {
    const before = [expense('anna', 120000n, everyone), expense('peter', 30000n, everyone)]
    // Peter's expense corrected from 300 to 600 DKK and Maria removed from it.
    const after = [before[0]!, expense('peter', 60000n, ['anna', 'peter'])]
    // Anna: 1,200 − 400 − 300 = +500 · Peter: 600 − 400 − 300 = −100 · Maria: −400
    expect(nets(computeBalances(everyone, after))).toEqual({ anna: 50000n, peter: -10000n, maria: -40000n })
  })

  it('11. deleting an expense removes its effect entirely', () => {
    const expenses = [expense('anna', 120000n, everyone), expense('peter', 30000n, everyone)]
    expect(nets(computeBalances(everyone, expenses.slice(0, 1)))).toEqual({ anna: 80000n, peter: -40000n, maria: -40000n })
  })

  it('no expenses: everyone at zero', () => {
    expect(nets(computeBalances(everyone, []))).toEqual({ anna: 0n, peter: 0n, maria: 0n })
  })

  it('keeps people who left the trip, so the total stays zero', () => {
    const b = computeBalances(['anna'], [expense('anna', 10000n, ['anna', 'former'])])
    expect(nets(b)).toEqual({ anna: 5000n, former: -5000n })
  })
})
