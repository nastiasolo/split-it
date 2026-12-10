import { Construction } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'

interface PagePlaceholderProps {
  title: string
  description: string
  phase: number
}

/** Temporary page body until the real screen is built. Removed by Phase 9. */
export function PagePlaceholder({ title, description, phase }: PagePlaceholderProps) {
  return (
    <Card>
      <EmptyState icon={Construction} title={title} description={`${description} (Coming in Phase ${phase}.)`} />
    </Card>
  )
}
