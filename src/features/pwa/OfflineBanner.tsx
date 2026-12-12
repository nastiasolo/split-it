import { WifiOff } from 'lucide-react'
import { useOnlineStatus } from './useOnlineStatus'

/**
 * Shown while the device is offline. Deliberately honest: already-loaded screens stay
 * visible, but nothing can be saved until the connection returns (there is no offline queue).
 */
export function OfflineBanner() {
  const online = useOnlineStatus()
  if (online) return null

  return (
    <div
      role="status"
      className="sticky top-0 z-30 flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-sm text-ink-fg"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      <span>
        <span className="font-semibold">You're offline.</span> You can look around, but changes can't be saved until
        you reconnect.
      </span>
    </div>
  )
}
