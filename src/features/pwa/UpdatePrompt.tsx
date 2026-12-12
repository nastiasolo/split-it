import { RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { buttonClasses } from '@/components/ui/button-classes'

/**
 * Asks before switching to a newly deployed version (registerType: 'prompt'), so an
 * update never reloads the page while someone is halfway through entering an expense.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-28 z-40 mx-auto flex max-w-md items-center gap-3 rounded-card bg-surface p-4 shadow-soft"
    >
      <p className="flex-1 text-sm">
        <span className="font-semibold">A new version of Split It is available.</span>
      </p>
      <button type="button" className={buttonClasses('lime', 'sm')} onClick={() => void updateServiceWorker(true)}>
        <RefreshCw className="size-4" aria-hidden />
        Reload
      </button>
      <button
        type="button"
        aria-label="Dismiss"
        className="rounded-full p-1 text-muted hover:bg-surface-2"
        onClick={() => setNeedRefresh(false)}
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  )
}
