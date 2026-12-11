import { TriangleAlert } from 'lucide-react'
import { getErrorMessage } from '@/lib/errors'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

interface ErrorStateProps {
  error: unknown
  onRetry?: () => void
}

export function ErrorState({ error, onRetry }: ErrorStateProps) {
  return (
    <EmptyState
      icon={TriangleAlert}
      title="Couldn't load this"
      description={getErrorMessage(error)}
      action={onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
    />
  )
}
