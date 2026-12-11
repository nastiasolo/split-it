import { avatarFill, initials } from '@/lib/avatar'
import { cn } from '@/lib/cn'

const SIZES = { sm: 'size-7 text-[11px]', md: 'size-10 text-sm', lg: 'size-12 text-base' } as const

interface AvatarProps {
  id: string
  name: string
  size?: keyof typeof SIZES
  className?: string
}

export function Avatar({ id, name, size = 'md', className }: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-display font-bold text-on-fill',
        avatarFill(id),
        SIZES[size],
        className,
      )}
    >
      {size === 'sm' ? initials(name).slice(0, 1) : initials(name)}
    </span>
  )
}

interface AvatarStackProps {
  people: Array<{ id: string; name: string }>
  max?: number
  ringClassName?: string
}

export function AvatarStack({ people, max = 4, ringClassName = 'ring-surface' }: AvatarStackProps) {
  const shown = people.slice(0, max)
  const extra = people.length - shown.length
  return (
    <div className="flex -space-x-1.5">
      {shown.map((p) => (
        <Avatar key={p.id} id={p.id} name={p.name} size="sm" className={cn('ring-2', ringClassName)} />
      ))}
      {extra > 0 && (
        <span
          className={cn(
            'inline-grid size-7 place-items-center rounded-full bg-surface-2 text-[11px] font-bold ring-2',
            ringClassName,
          )}
        >
          +{extra}
        </span>
      )}
    </div>
  )
}
