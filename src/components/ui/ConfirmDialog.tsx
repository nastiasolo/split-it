import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from './Button'
import type { ButtonVariant } from './button-classes'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  confirmVariant?: ButtonVariant
  loading?: boolean
  /** Shown inside the dialog, e.g. when the action failed. */
  error?: string | null
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Confirmation for destructive or important actions, built on the native <dialog>:
 * it traps focus, closes on Escape and is announced as a modal by screen readers.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  confirmVariant = 'primary',
  loading = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    // jsdom has no showModal(); fall back to the open attribute there.
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!loading) onCancel()
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-card bg-surface p-6 text-text shadow-float backdrop:bg-black/50"
    >
      {open && (
        <>
          <h2 id="confirm-dialog-title" className="text-xl font-extrabold">
            {title}
          </h2>
          {children && <div className="mt-2 text-sm text-muted">{children}</div>}
          {error && (
            <p role="alert" className="mt-3 text-sm text-negative">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="ghost" onClick={onCancel} disabled={loading}>
              Cancel
            </Button>
            <Button variant={confirmVariant} onClick={onConfirm} loading={loading}>
              {confirmLabel}
            </Button>
          </div>
        </>
      )}
    </dialog>
  )
}
