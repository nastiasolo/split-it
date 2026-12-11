import { Check, ChevronDown, Loader2, Pencil, RefreshCw } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Amount } from '@/components/ui/Amount'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Input } from '@/components/ui/Input'
import { POPULAR_CURRENCIES } from '@/features/trips/schema'
import { cn } from '@/lib/cn'
import { CURRENCIES, getCurrency } from '@/lib/currencies'
import { getErrorMessage } from '@/lib/errors'
import { formatDate } from '@/lib/format'
import { formatRate, parseAmount } from '@/lib/money'
import { EXPENSE_CATEGORIES, type TripMember } from '@/types/domain'
import type { ExpenseInput } from './api'
import { CATEGORY_META } from './categories'
import {
  buildExpenseDraft,
  customSharesTotal,
  equalSharesAsInputs,
  MAX_COMMENT_LENGTH,
  type AutoRate,
  type ExpenseFormValues,
} from './form'
import { useAutoRate } from './hooks'

/** The rate an existing expense was saved with, reused while its currency and date are unchanged. */
export interface StoredRate {
  currency: string
  expenseDate: string
  rate: string
  rateDate: string | null
}

export interface ExpenseFormProps {
  members: TripMember[]
  baseCurrency: string
  initialValues: ExpenseFormValues
  storedRate?: StoredRate
  submitLabel: string
  onSubmit: (input: ExpenseInput) => Promise<void>
  error?: unknown
}

const fieldClass =
  'h-11 w-full appearance-none rounded-xl border border-border bg-surface pr-9 pl-3 text-base outline-none transition focus:border-focus focus:ring-2 focus:ring-focus/25'

function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null
  return (
    <p id={id} className="text-sm text-negative">
      {children}
    </p>
  )
}

function currencyOptions(baseCurrency: string) {
  const first = [baseCurrency, ...POPULAR_CURRENCIES.filter((c) => c !== baseCurrency && CURRENCIES.has(c))]
  const rest = [...CURRENCIES.keys()].filter((c) => !first.includes(c))
  return { first, rest }
}

function RateRow({
  values,
  baseCurrency,
  autoRate,
  error,
  onChange,
}: {
  values: ExpenseFormValues
  baseCurrency: string
  autoRate: AutoRate
  error?: string
  onChange: (patch: Partial<ExpenseFormValues>) => void
}) {
  const rateId = useId()
  const manual = values.rateMode === 'manual' || autoRate.status === 'error'

  if (manual) {
    return (
      <div className="flex flex-col gap-2">
        {autoRate.status === 'error' && values.rateMode !== 'manual' && (
          <p className="text-sm text-ink-muted">{autoRate.message}</p>
        )}
        <label htmlFor={rateId} className="text-sm text-ink-muted">
          Exchange rate: 1 {values.currency} in {baseCurrency}
        </label>
        <div className="flex gap-2">
          <input
            id={rateId}
            inputMode="decimal"
            autoComplete="off"
            placeholder="e.g. 0.1950"
            value={values.manualRate}
            aria-invalid={error ? true : undefined}
            onChange={(e) => onChange({ manualRate: e.target.value, rateMode: 'manual' })}
            className="h-11 min-w-0 flex-1 rounded-xl bg-ink-2 px-3 text-base text-ink-fg outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-lime"
          />
          {autoRate.status !== 'error' && (
            <Button variant="lime" size="sm" className="h-11" onClick={() => onChange({ rateMode: 'auto' })}>
              <RefreshCw className="size-4" aria-hidden />
              Live rate
            </Button>
          )}
        </div>
        {error && <p className="text-sm font-semibold text-pink">{error}</p>}
      </div>
    )
  }

  if (autoRate.status === 'ready') {
    const latestInstead = autoRate.rateDate !== values.expenseDate
    return (
      <div className="flex items-center justify-between gap-3 text-sm">
        <p className="text-ink-muted">
          <span className="font-semibold text-ink-fg">
            1 {values.currency} = {formatRate(autoRate.rate)} {baseCurrency}
          </span>
          <br />
          {latestInstead ? `Rate from ${formatDate(autoRate.rateDate)} (latest available)` : `Rate for ${formatDate(autoRate.rateDate)}`}
        </p>
        <button
          type="button"
          onClick={() => onChange({ rateMode: 'manual', manualRate: values.manualRate || formatRate(autoRate.rate) })}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink-2 px-3 py-1.5 font-semibold hover:opacity-90"
        >
          <Pencil className="size-3.5" aria-hidden />
          Edit rate
        </button>
      </div>
    )
  }

  return (
    <p className="flex items-center gap-2 text-sm text-ink-muted" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      Fetching the exchange rate…
    </p>
  )
}

export function ExpenseForm({ members, baseCurrency, initialValues, storedRate, submitLabel, onSubmit, error }: ExpenseFormProps) {
  const [values, setValues] = useState(initialValues)
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const ids = { amount: useId(), currency: useId(), paidBy: useId(), comment: useId() }
  const update = (patch: Partial<ExpenseFormValues>) => setValues((v) => ({ ...v, ...patch }))

  const foreign = values.currency !== baseCurrency
  // Editing: keep the saved rate while currency and date are unchanged (rates are snapshots).
  const useStored =
    !!storedRate && storedRate.currency === values.currency && storedRate.expenseDate === values.expenseDate
  const fetched = useAutoRate(values.currency, baseCurrency, values.expenseDate, foreign && !useStored && values.rateMode === 'auto')
  const autoRate: AutoRate =
    useStored && storedRate
      ? { status: 'ready', rate: storedRate.rate, rateDate: storedRate.rateDate ?? storedRate.expenseDate }
      : foreign && values.rateMode === 'manual'
        ? { status: 'not_needed' }
        : fetched

  const draft = buildExpenseDraft(values, { members, baseCurrency, autoRate })
  const errors = submitted && !draft.ok ? draft.errors : {}
  const units = CURRENCIES.get(values.currency)?.minorUnits ?? 2
  const preview = draft.ok ? draft.preview : null
  const shareOf = (userId: string) => preview?.splits.find((s) => s.userId === userId)
  const { first, rest } = currencyOptions(baseCurrency)

  const submit = async () => {
    setSubmitted(true)
    if (!draft.ok) return
    setSaving(true)
    try {
      await onSubmit(draft.input)
    } catch {
      // shown through `error`
    } finally {
      setSaving(false)
    }
  }

  const setMethod = (splitMethod: ExpenseFormValues['splitMethod']) => {
    if (splitMethod === values.splitMethod) return
    if (splitMethod === 'custom' && Object.keys(values.customShares).length === 0) {
      update({ splitMethod, customShares: equalSharesAsInputs(values, members) })
    } else {
      update({ splitMethod })
    }
  }

  const assigned = customSharesTotal(values)
  const parsedTotal = preview?.splits.reduce((s, x) => s + x.shareMinor, 0n)

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="flex flex-col gap-4"
    >
      {/* Amount + currency + conversion */}
      <section className="relative overflow-hidden rounded-card bg-ink p-5 text-ink-fg shadow-float">
        <div aria-hidden className="absolute -top-16 -right-12 size-44 rounded-full bg-violet/30 blur-2xl" />
        <div className="relative flex flex-col gap-4">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor={ids.amount} className="text-sm text-ink-muted">
                Amount
              </label>
              <input
                id={ids.amount}
                inputMode="decimal"
                autoComplete="off"
                placeholder={units === 0 ? '0' : `0.${'0'.repeat(units)}`}
                value={values.amount}
                aria-invalid={errors.amount ? true : undefined}
                aria-describedby={errors.amount ? `${ids.amount}-error` : undefined}
                onChange={(e) => update({ amount: e.target.value })}
                className="tabular mt-1 w-full bg-transparent font-display text-5xl font-extrabold outline-none placeholder:text-ink-muted/60"
              />
            </div>
            <div className="relative shrink-0">
              <label htmlFor={ids.currency} className="sr-only">
                Currency
              </label>
              <select
                id={ids.currency}
                value={values.currency}
                onChange={(e) => update({ currency: e.target.value })}
                className="h-11 w-28 appearance-none truncate rounded-full bg-lime pr-9 pl-4 font-semibold text-on-fill outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <optgroup label="Common">
                  {first.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="All currencies">
                  {rest.map((code) => (
                    <option key={code} value={code}>
                      {code} · {getCurrency(code).name}
                    </option>
                  ))}
                </optgroup>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-on-fill" aria-hidden />
            </div>
          </div>
          {errors.amount && (
            <p id={`${ids.amount}-error`} className="text-sm font-semibold text-pink">
              {errors.amount}
            </p>
          )}

          {foreign && (
            <div className="flex flex-col gap-3 border-t border-white/10 pt-4">
              <RateRow values={values} baseCurrency={baseCurrency} autoRate={autoRate} error={errors.rate} onChange={update} />
              {preview && (
                <p className="text-sm text-ink-muted">
                  Counts as{' '}
                  <Amount minor={preview.baseAmountMinor} currency={baseCurrency} className="font-semibold text-ink-fg" /> in
                  balances
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Details */}
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.paidBy} className="text-sm font-medium">
            Paid by
          </label>
          <div className="relative">
            <select
              id={ids.paidBy}
              value={values.paidBy}
              onChange={(e) => update({ paidBy: e.target.value })}
              className={fieldClass}
            >
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          </div>
          <FieldError>{errors.paidBy}</FieldError>
        </div>

        <Input
          label="Date"
          type="date"
          value={values.expenseDate}
          error={errors.expenseDate}
          onChange={(e) => update({ expenseDate: e.target.value })}
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-medium">Category (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {EXPENSE_CATEGORIES.map((c) => {
              const { label, icon: Icon } = CATEGORY_META[c]
              return (
                <Chip key={c} selected={values.category === c} onClick={() => update({ category: values.category === c ? '' : c })}>
                  <Icon className="size-4" aria-hidden />
                  {label}
                </Chip>
              )
            })}
          </div>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.comment} className="text-sm font-medium">
            Comment (optional)
          </label>
          <textarea
            id={ids.comment}
            rows={2}
            maxLength={MAX_COMMENT_LENGTH + 50}
            placeholder="Dinner at the night market"
            value={values.comment}
            onChange={(e) => update({ comment: e.target.value })}
            className="rounded-xl border border-border bg-surface px-3 py-2.5 text-base outline-none transition placeholder:text-muted focus:border-focus focus:ring-2 focus:ring-focus/25"
          />
          <FieldError>{errors.comment}</FieldError>
        </div>
      </Card>

      {/* Split */}
      <Card className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold">Split</h2>
          <div role="radiogroup" aria-label="How to split" className="flex rounded-full bg-surface-2 p-1">
            {(['equal', 'custom'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={values.splitMethod === m}
                onClick={() => setMethod(m)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-sm font-semibold transition',
                  values.splitMethod === m ? 'bg-primary text-primary-fg' : 'text-muted hover:text-text',
                )}
              >
                {m === 'equal' ? 'Equally' : 'Custom amounts'}
              </button>
            ))}
          </div>
        </div>

        <ul className="flex flex-col">
          {members.map((m) => {
            const share = shareOf(m.userId)
            if (values.splitMethod === 'equal') {
              const checked = values.participants.includes(m.userId)
              return (
                <li key={m.userId}>
                  <label className="flex cursor-pointer items-center gap-3 py-2.5">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={checked}
                      onChange={() =>
                        update({
                          participants: checked
                            ? values.participants.filter((id) => id !== m.userId)
                            : [...values.participants, m.userId],
                        })
                      }
                    />
                    <span
                      aria-hidden
                      className={cn(
                        'grid size-6 shrink-0 place-items-center rounded-md border-2 transition',
                        checked ? 'border-primary bg-primary text-primary-fg' : 'border-border',
                      )}
                    >
                      {checked && <Check className="size-4" />}
                    </span>
                    <Avatar id={m.userId} name={m.displayName} />
                    <span className="min-w-0 flex-1 truncate font-medium">{m.displayName}</span>
                    {checked && share && <Amount minor={share.shareMinor} currency={values.currency} className="text-sm text-muted" />}
                  </label>
                </li>
              )
            }
            const shareError = errors.customShares?.[m.userId]
            return (
              <li key={m.userId} className="flex items-center gap-3 py-2">
                <Avatar id={m.userId} name={m.displayName} />
                <label htmlFor={`share-${m.userId}`} className="min-w-0 flex-1 truncate font-medium">
                  {m.displayName}
                </label>
                <div className="flex flex-col items-end">
                  <input
                    id={`share-${m.userId}`}
                    aria-label={`${m.displayName}'s share`}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0"
                    value={values.customShares[m.userId] ?? ''}
                    aria-invalid={shareError ? true : undefined}
                    onChange={(e) => update({ customShares: { ...values.customShares, [m.userId]: e.target.value } })}
                    className={cn(
                      'tabular h-10 w-28 rounded-xl border bg-surface px-3 text-right text-base outline-none focus:border-focus focus:ring-2 focus:ring-focus/25',
                      shareError ? 'border-negative' : 'border-border',
                    )}
                  />
                  {shareError && <span className="mt-1 text-xs text-negative">{shareError}</span>}
                </div>
              </li>
            )
          })}
        </ul>

        {values.splitMethod === 'custom' && (
          <CustomTotal amount={values.amount} assigned={assigned} confirmed={parsedTotal} currency={values.currency} units={units} />
        )}
        <FieldError>{errors.split}</FieldError>
      </Card>

      {error != null && (
        <p role="alert" className="rounded-2xl bg-negative-soft p-3 text-sm text-negative">
          {getErrorMessage(error)}
        </p>
      )}
      {submitted && !draft.ok && (
        <p role="alert" className="text-sm text-negative">
          Check the highlighted fields.
        </p>
      )}
      <Button type="submit" size="lg" loading={saving}>
        {submitLabel}
      </Button>
    </form>
  )
}

function CustomTotal({
  amount,
  assigned,
  confirmed,
  currency,
  units,
}: {
  amount: string
  assigned: bigint
  confirmed: bigint | undefined
  currency: string
  units: number
}) {
  const parsed = parseAmount(amount, units)
  const total = parsed.ok ? parsed.value : null
  if (total === null || total === 0n) return null
  const left = total - assigned
  return (
    <p className={cn('text-sm', confirmed === total ? 'text-positive' : 'text-muted')} aria-live="polite">
      {confirmed === total ? (
        'All of it is assigned.'
      ) : left > 0n ? (
        <>
          <Amount minor={left} currency={currency} /> left to assign
        </>
      ) : (
        <>
          <Amount minor={-left} currency={currency} /> too much assigned
        </>
      )}
    </p>
  )
}
