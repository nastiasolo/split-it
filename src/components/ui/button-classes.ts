import { cn } from '@/lib/cn'

/** Shared button styling — also used for links that look like buttons. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'lime'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-fg hover:opacity-90',
  secondary: 'bg-surface text-text shadow-soft hover:bg-surface-2',
  ghost: 'text-text hover:bg-surface-2',
  danger: 'bg-negative text-white hover:opacity-90',
  lime: 'bg-lime text-on-fill hover:brightness-95',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-12 px-5 text-[15px]',
  lg: 'h-14 px-6 text-base',
}

export const buttonClasses = (
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
) =>
  cn(
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition',
    'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
    VARIANTS[variant],
    SIZES[size],
    className,
  )
