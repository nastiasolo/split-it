import { zodResolver } from '@hookform/resolvers/zod'
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import type { IdeaInput } from './api'
import { ideaFormSchema, toIdeaInput, type IdeaFormValues } from './schema'

interface IdeaFormProps {
  /** Read once, when the form opens: later refreshes never overwrite what's being typed. */
  defaultValues: IdeaFormValues
  submitLabel: string
  onSubmit: (input: IdeaInput) => Promise<void>
  /** Last submit error, shown above the button. */
  error?: unknown
}

export function IdeaForm({ defaultValues, submitLabel, onSubmit, error }: IdeaFormProps) {
  const noteId = useId()
  const form = useForm<IdeaFormValues>({ resolver: zodResolver(ideaFormSchema), defaultValues })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(toIdeaInput(values))
    } catch {
      // The parent shows the failure through the `error` prop; keep the user's input.
    }
  })

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <Input label="Title" placeholder="Wat Arun at sunset" error={errors.title?.message} {...form.register('title')} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={noteId} className="text-sm font-medium">
            Note (optional)
          </label>
          <textarea
            id={noteId}
            rows={3}
            placeholder="Closed on Mondays"
            aria-invalid={errors.note ? true : undefined}
            aria-describedby={errors.note ? `${noteId}-error` : undefined}
            className={cn(
              'rounded-xl border bg-surface px-3 py-2.5 text-base outline-none transition placeholder:text-muted focus:border-focus focus:ring-2 focus:ring-focus/25',
              errors.note ? 'border-negative' : 'border-border',
            )}
            {...form.register('note')}
          />
          {errors.note && (
            <p id={`${noteId}-error`} className="text-sm text-negative">
              {errors.note.message}
            </p>
          )}
        </div>
        <Input
          label="Link (optional)"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="Map, website or post"
          error={errors.url?.message}
          {...form.register('url')}
        />
      </Card>

      {error != null && (
        <p role="alert" className="text-sm text-negative">
          {getErrorMessage(error)}
        </p>
      )}
      <Button type="submit" size="lg" loading={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  )
}
