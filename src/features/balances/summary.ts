/**
 * Plain-text settle-up summary, for pasting into a group chat.
 */
import { getMinorUnits } from '@/lib/currencies'
import { formatMoney } from '@/lib/format'
import type { MemberBalance, Transfer, Trip, TripMember } from '@/types/domain'

export function settlementSummary(
  trip: Pick<Trip, 'name' | 'baseCurrency'>,
  members: TripMember[],
  balances: MemberBalance[],
  transfers: Transfer[],
  totalMinor: bigint,
): string {
  const units = getMinorUnits(trip.baseCurrency)
  const money = (minor: bigint) => formatMoney(minor, trip.baseCurrency, units).replace(/[  ]/g, ' ')
  const name = (id: string) => members.find((m) => m.userId === id)?.displayName ?? 'Former member'

  const lines = [`${trip.name} — balances`, `Total spent: ${money(totalMinor)}`, '']
  for (const b of balances) {
    const state =
      b.netMinor === 0n ? 'settled up' : b.netMinor > 0n ? `gets back ${money(b.netMinor)}` : `owes ${money(-b.netMinor)}`
    lines.push(`• ${name(b.userId)}: ${state}`)
  }
  lines.push('')
  if (transfers.length === 0) {
    lines.push('Everyone is settled up.')
  } else {
    lines.push('To settle up:')
    for (const t of transfers) lines.push(`• ${name(t.fromUserId)} → ${name(t.toUserId)}: ${money(t.amountMinor)}`)
  }
  return lines.join('\n')
}
