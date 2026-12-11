import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import { CURRENCIES } from '@/lib/currencies'
import { getErrorMessage } from '@/lib/errors'
import { POPULAR_CURRENCIES, tripFormSchema, type TripFormValues } from './schema'

const popular = POPULAR_CURRENCIES.filter((code) => CURRENCIES.has(code))
const others = [...CURRENCIES.values()].filter((c) => !(popular as readonly string[]).includes(c.code))

export interface TripFormProps {
  defaultValues: TripFormValues
  submitLabel: string
  onSubmit: (values: TripFormValues) => Promise<void>
  /** Last submit error, shown above the button. */
  error?: unknown
  /** The base currency can't change once the trip has expenses. */
  currencyLocked?: boolean
  disabled?: boolean
  /** Editing: keep the button disabled until something changed. */
  requireChanges?: boolean
}

export function TripForm({
  defaultValues,
  submitLabel,
  onSubmit,
  error,
  currencyLocked,
  disabled,
  requireChanges = false,
}: TripFormProps) {
  const currencyId = useId()
  const form = useForm<TripFormValues>({ resolver: zodResolver(tripFormSchema), defaultValues })
  const { errors, isSubmitting, isDirty } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(values)
      form.reset(values) // the saved values are the new baseline (isDirty → false)
    } catch {
      // The parent shows the failure through the `error` prop; keep the user's input.
    }
  })

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      <fieldset disabled={disabled} className="contents">
        <Input label="Trip name" placeholder="Summer in Lisbon" maxLength={80} error={errors.name?.message} {...form.register('name')} />
        <Input
          label="Destination (optional)"
          placeholder="Lisbon, Portugal"
          maxLength={80}
          error={errors.destination?.message}
          {...form.register('destination')}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Start date" type="date" error={errors.startDate?.message} {...form.register('startDate')} />
          <Input label="End date" type="date" error={errors.endDate?.message} {...form.register('endDate')} />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={currencyId} className="text-sm font-medium">
            Base currency
          </label>
          <div className="relative">
            <select
              id={currencyId}
              disabled={currencyLocked}
              aria-describedby={`${currencyId}-hint`}
              className={cn(
                'h-11 w-full appearance-none rounded-xl border bg-surface pr-9 pl-3 text-base outline-none transition',
                'focus:border-focus focus:ring-2 focus:ring-focus/25 disabled:opacity-60',
                errors.baseCurrency ? 'border-negative' : 'border-border',
              )}
              {...form.register('baseCurrency')}
            >
              <optgroup label="Popular">
                {popular.map((code) => (
                  <option key={code} value={code}>
                    {code} · {CURRENCIES.get(code)?.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All currencies">
                {others.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </optgroup>
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          </div>
          <p id={`${currencyId}-hint`} className={cn('text-sm', errors.baseCurrency ? 'text-negative' : 'text-muted')}>
            {errors.baseCurrency?.message ??
              (currencyLocked
                ? 'Locked because this trip already has expenses.'
                : 'Balances are calculated in this currency. It can only be changed before the first expense.')}
          </p>
        </div>
      </fieldset>

      {error != null && (
        <p role="alert" className="text-sm text-negative">
          {getErrorMessage(error)}
        </p>
      )}
      {!disabled && (
        <Button type="submit" size="lg" loading={isSubmitting} disabled={requireChanges && !isDirty}>
          {submitLabel}
        </Button>
      )}
    </form>
  )
}
