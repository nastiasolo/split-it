import type { ReactNode } from 'react'

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="min-w-0 text-xl font-bold">{title}</h2>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
