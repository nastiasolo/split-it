import { cn } from '@/lib/cn'
import { formatMoney } from '@/lib/format'

export interface AmountProps {
  /** Integer amount in minor units, e.g. 150000n = 1,500.00 */
  minor: bigint
  currency: string
  minorUnits: number
  /** 'balance' colours positive/negative and always shows the sign. */
  tone?: 'neutral' | 'balance'
  className?: string
}

export function Amount({ minor, currency, minorUnits, tone = 'neutral', className }: AmountProps) {
  const isBalance = tone === 'balance'
  return (
    <span
      className={cn(
        'tabular whitespace-nowrap',
        isBalance && minor > 0n && 'text-positive',
        isBalance && minor < 0n && 'text-negative',
        className,
      )}
    >
      {formatMoney(minor, currency, minorUnits, { signDisplay: isBalance ? 'exceptZero' : 'auto' })}
    </span>
  )
}
