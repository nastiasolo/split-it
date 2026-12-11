import { Link, Outlet } from 'react-router'
import { Avatar } from '@/components/ui/Avatar'
import { useCurrentUser } from '@/features/auth/useCurrentUser'

/** Top-level layout for signed-in pages: header + page content. */
export function AppShell() {
  const user = useCurrentUser()

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-1 font-display text-xl font-extrabold tracking-tight">
            split<span className="sticker bg-lime text-sm">it</span>
          </Link>
          <Link to="/profile" aria-label="Profile" className="rounded-full transition hover:opacity-80">
            <Avatar id={user.id} name={user.displayName} />
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-2 pb-10">
        <Outlet />
      </main>
    </div>
  )
}
