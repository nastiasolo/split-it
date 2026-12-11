import { ArrowLeftRight, LayoutGrid, Plus, ReceiptText, Users, type LucideIcon } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import { cn } from '@/lib/cn'

const TABS: Array<{ to: string; label: string; icon: LucideIcon; end?: boolean }> = [
  { to: '', label: 'Overview', icon: LayoutGrid, end: true },
  { to: 'expenses', label: 'Expenses', icon: ReceiptText },
  { to: 'balances', label: 'Balances', icon: ArrowLeftRight },
  { to: 'members', label: 'Members', icon: Users },
]

/**
 * Floating dark pill navigation. The active tab expands to show its label;
 * the others are icon-only (with accessible names). The "+" adds an expense.
 */
export function TripNav({ tripId, canAdd }: { tripId: string; canAdd: boolean }) {
  const base = `/trips/${tripId}`
  return (
    <nav
      aria-label="Trip sections"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-ink p-1.5 shadow-float dark:ring-1 dark:ring-border">
        <ul className="flex items-center gap-1">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <li key={label}>
              <NavLink
                to={to ? `${base}/${to}` : base}
                end={end}
                aria-label={label}
                className={({ isActive }) =>
                  cn(
                    'flex h-12 items-center gap-2 rounded-full transition-all',
                    isActive
                      ? 'bg-lime px-4 text-on-fill'
                      : 'w-12 justify-center text-ink-muted hover:bg-ink-2 hover:text-ink-fg',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon className="size-5 shrink-0" aria-hidden />
                    {isActive && <span className="text-sm font-semibold">{label}</span>}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
        {canAdd && (
          <Link
            to={`${base}/expenses/new`}
            aria-label="Add expense"
            className="ml-1 grid size-12 place-items-center rounded-full bg-violet text-on-fill transition hover:brightness-105 active:scale-95"
          >
            <Plus className="size-6" aria-hidden />
          </Link>
        )}
      </div>
    </nav>
  )
}
