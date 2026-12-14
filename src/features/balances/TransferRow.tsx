import { ArrowRight } from 'lucide-react'
import { Amount } from '@/components/ui/Amount'
import { Avatar } from '@/components/ui/Avatar'
import type { Transfer, TripMember } from '@/types/domain'

interface TransferRowProps {
  transfer: Transfer
  members: TripMember[]
  currency: string
  currentUserId: string
}

export function TransferRow({ transfer, members, currency, currentUserId }: TransferRowProps) {
  const nameOf = (id: string) =>
    id === currentUserId ? 'You' : (members.find((m) => m.userId === id)?.displayName.split(' ')[0] ?? 'Former member')
  const fullName = (id: string) => members.find((m) => m.userId === id)?.displayName ?? 'Former member'
  const from = nameOf(transfer.fromUserId)
  const to = nameOf(transfer.toUserId)

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
      <div className="flex shrink-0 items-center gap-1">
        <Avatar id={transfer.fromUserId} name={fullName(transfer.fromUserId)} size="sm" />
        <ArrowRight className="size-4 text-muted" aria-hidden />
        <Avatar id={transfer.toUserId} name={fullName(transfer.toUserId)} size="sm" />
      </div>
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <span className="font-semibold">{from}</span> {from === 'You' ? 'pay' : 'pays'}{' '}
        <span className="font-semibold">{to === 'You' ? 'you' : to}</span>
      </p>
      <Amount minor={transfer.amountMinor} currency={currency} className="shrink-0 font-display font-bold whitespace-nowrap" />
    </div>
  )
}
