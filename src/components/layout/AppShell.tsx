import { CircleUserRound } from 'lucide-react'
import { Link, Outlet } from 'react-router'

/** Top-level layout for signed-in pages: header + page content. */
export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-border bg-bg/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="grid size-8 place-items-center rounded-xl bg-accent text-accent-fg">S</span>
            Split It
          </Link>
          <Link
            to="/profile"
            aria-label="Profile"
            className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-text"
          >
            <CircleUserRound className="size-6" aria-hidden />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
