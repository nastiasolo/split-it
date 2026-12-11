import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/** Native select (best on mobile) styled as a pill. Pass an aria-label or a <label>. */
export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <div className={cn('relative', className)}>
      <select
        className="h-10 w-full appearance-none truncate rounded-full bg-surface pr-9 pl-4 text-sm font-medium shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-focus"
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  )
}
