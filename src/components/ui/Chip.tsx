import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

interface ChipProps extends ComponentProps<'button'> {
  selected: boolean
}

export function Chip({ selected, className, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition',
        selected ? 'bg-primary text-primary-fg' : 'bg-surface text-text shadow-soft hover:bg-surface-2',
        className,
      )}
      {...props}
    />
  )
}
