import { describe, expect, it } from 'vitest'
import { fixtureTripDetails } from '@/test/fixtures'
import { settlementSummary } from './summary'

describe('settlementSummary', () => {
  it('lists everyone’s balance and the transfers in plain text', () => {
    const d = fixtureTripDetails('t-thailand')
    expect(settlementSummary(d.trip, d.members, d.balances, d.transfers, d.totalMinor)).toBe(
      [
        'Thailand Winter — balances',
        'Total spent: DKK 7,622.75',
        '',
        '• Anna Larsen: gets back DKK 2,176.31',
        '• Peter Holm: gets back DKK 358.32',
        '• Maria Costa: owes DKK 1,684.69',
        '• Jonas Berg: owes DKK 849.94',
        '',
        'To settle up:',
        '• Maria Costa → Anna Larsen: DKK 1,684.69',
        '• Jonas Berg → Anna Larsen: DKK 491.62',
        '• Jonas Berg → Peter Holm: DKK 358.32',
      ].join('\n'),
    )
  })

  it('says when everyone is settled', () => {
    const d = fixtureTripDetails('t-italy')
    expect(settlementSummary(d.trip, d.members, d.balances, d.transfers, d.totalMinor)).toContain('Everyone is settled up.')
  })
})
