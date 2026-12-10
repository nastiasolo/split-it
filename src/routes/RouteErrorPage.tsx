import { TriangleAlert } from 'lucide-react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { getErrorMessage } from '@/lib/errors'
import { NotFoundPage } from './NotFoundPage'

/** Shown when a page throws while rendering or loading. */
export function RouteErrorPage() {
  const error = useRouteError()
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />

  if (import.meta.env.DEV) console.error(error)
  return (
    <div className="mx-auto max-w-md py-12">
      <EmptyState
        icon={TriangleAlert}
        title="Something went wrong"
        description={getErrorMessage(error)}
        action={<Button onClick={() => window.location.reload()}>Reload</Button>}
      />
    </div>
  )
}
