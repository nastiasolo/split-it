import { MapPinOff } from 'lucide-react'
import { Link } from 'react-router'
import { buttonClasses } from '@/components/ui/button-classes'
import { EmptyState } from '@/components/ui/EmptyState'

export function NotFoundPage() {
  return (
    <EmptyState
      icon={MapPinOff}
      title="Page not found"
      description="This page doesn't exist or you don't have access to it."
      action={
        <Link to="/" className={buttonClasses('primary')}>
          Go to my trips
        </Link>
      }
    />
  )
}
