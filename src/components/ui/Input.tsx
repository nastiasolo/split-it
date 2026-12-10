import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'

export interface InputProps extends ComponentProps<'input'> {
  label: string
  hint?: string
  error?: string
}

/**
 * Labelled text input with hint and validation error.
 * Works with React Hook Form: `<Input label="Name" {...register('name')} error={errors.name?.message} />`
 * (React 19 passes `ref` through as a normal prop.)
 */
export function Input({ label, hint, error, className, id, ...props }: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'h-11 rounded-xl border bg-surface px-3 text-base outline-none transition',
          'placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/25',
          error ? 'border-negative' : 'border-border',
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-negative">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
