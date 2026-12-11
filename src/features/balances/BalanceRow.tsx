import { Amount } from '@/components/ui/Amount'
import { Avatar } from '@/components/ui/Avatar'
import type { MemberBalance, TripMember } from '@/types/domain'

interface BalanceRowProps {
  balance: MemberBalance
  member: TripMember | undefined
  currency: string
  isMe: boolean
  /** Largest absolute balance in the trip, for the bar width. */
  maxAbs: bigint
  detailed?: boolean
}

function balanceLabel(net: bigint, isMe: boolean): string {
  if (net === 0n) return 'Settled up'
  if (net > 0n) return isMe ? 'You get back' : 'Gets back'
  return isMe ? 'You owe' : 'Owes'
}

/** Bar width as a percentage, computed in integer maths (min 4% so tiny balances are visible). */
function barPercent(net: bigint, maxAbs: bigint): number {
  if (maxAbs === 0n || net === 0n) return 0
  const abs = net < 0n ? -net : net
  return Math.max(4, Number((abs * 100n) / maxAbs))
}

export function BalanceRow({ balance, member, currency, isMe, maxAbs, detailed = false }: BalanceRowProps) {
  const name = member?.displayName ?? 'Former member'
  const net = balance.netMinor
  const pct = barPercent(net, maxAbs)

  return (
    <div className="flex items-center gap-3 py-2.5">
      <Avatar id={balance.userId} name={name} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate font-semibold">
            {name}
            {isMe && <span className="ml-1.5 text-xs font-medium text-muted">(you)</span>}
          </p>
          <Amount minor={net} currency={currency} tone="balance" className="font-display text-lg font-bold" />
        </div>
        <p className="text-sm text-muted">{balanceLabel(net, isMe)}</p>
        {/* Diverging bar: owes grows left from the centre, gets back grows right. */}
        <div className="mt-2 grid h-1.5 grid-cols-2 gap-0.5" aria-hidden>
          <div className="flex justify-end overflow-hidden rounded-l-full bg-surface-2">
            {net < 0n && <div className="rounded-l-full bg-negative" style={{ width: `${pct}%` }} />}
          </div>
          <div className="overflow-hidden rounded-r-full bg-surface-2">
            {net > 0n && <div className="h-full rounded-r-full bg-positive" style={{ width: `${pct}%` }} />}
          </div>
        </div>
        {detailed && (
          <p className="mt-1.5 text-xs text-muted">
            Paid <Amount minor={balance.paidMinor} currency={currency} /> · Share{' '}
            <Amount minor={balance.owedMinor} currency={currency} />
          </p>
        )}
      </div>
    </div>
  )
}
