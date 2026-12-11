import { cn } from '@/lib/cn'
import { getMinorUnits } from '@/lib/currencies'
import { formatMoneyParts } from '@/lib/format'

interface BigAmountProps {
  minor: bigint
  currency: string
  signed?: boolean
  className?: string
}

/** Hero-size figure: small currency code, large whole number, small raised decimals. */
export function BigAmount({ minor, currency, signed = false, className }: BigAmountProps) {
  const p = formatMoneyParts(minor, currency, getMinorUnits(currency), {
    signDisplay: signed ? 'exceptZero' : 'auto',
  })
  return (
    <p className={cn('flex items-start font-display font-extrabold tabular leading-none', className)}>
      <span className="mt-[0.12em] mr-1.5 text-[0.36em] font-bold tracking-wide opacity-70">
        {p.currency}
      </span>
      <span className="text-[1em] tracking-[-0.035em]">
        {p.sign}
        {p.integer}
      </span>
      {p.fraction && <span className="mt-[0.08em] ml-0.5 text-[0.45em] tracking-tight">.{p.fraction}</span>}
    </p>
  )
}
