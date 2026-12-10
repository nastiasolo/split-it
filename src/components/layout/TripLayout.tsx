import { ArrowLeftRight, LayoutDashboard, ReceiptText, Settings, Users, type LucideIcon } from 'lucide-react'
import { Link, NavLink, Outlet, useParams } from 'react-router'
import { cn } from '@/lib/cn'

const TABS: Array<{ to: string; label: string; icon: LucideIcon; end?: boolean }> = [
  { to: '', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: 'expenses', label: 'Expenses', icon: ReceiptText },
  { to: 'balances', label: 'Balances', icon: ArrowLeftRight },
  { to: 'members', label: 'Members', icon: Users },
]

/**
 * Layout for /trips/:tripId/*.
 * Mobile: fixed bottom tab bar (thumb-reachable). Desktop: tabs under the trip header.
 */
export function TripLayout() {
  const { tripId } = useParams()

  return (
    <div className="pb-24 sm:pb-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Link to="/" className="text-sm text-muted hover:text-text">
            ← All trips
          </Link>
          {/* Real trip name is loaded in Phase 3 (mock) / Phase 5 (database). */}
          <h1 className="truncate text-2xl font-bold tracking-tight">Trip</h1>
        </div>
        <Link
          to={`/trips/${tripId}/settings`}
          aria-label="Trip settings"
          className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
        >
          <Settings className="size-5" aria-hidden />
        </Link>
      </div>

      <nav
        aria-label="Trip sections"
        className={cn(
          'fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 pb-safe backdrop-blur',
          'sm:static sm:mb-6 sm:border-t-0 sm:border-b sm:bg-transparent sm:pb-0 sm:backdrop-blur-none',
        )}
      >
        <ul className="mx-auto flex max-w-4xl justify-around sm:justify-start sm:gap-1">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <li key={label} className="flex-1 sm:flex-none">
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-0.5 py-2 text-xs font-medium transition',
                    'sm:flex-row sm:gap-2 sm:border-b-2 sm:px-3 sm:py-3 sm:text-sm',
                    isActive
                      ? 'text-accent sm:border-accent'
                      : 'text-muted hover:text-text sm:border-transparent',
                  )
                }
              >
                <Icon className="size-5 sm:size-4" aria-hidden />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <Outlet />
    </div>
  )
}
