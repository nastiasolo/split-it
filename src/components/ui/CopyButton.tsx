import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './Button'
import type { ButtonSize, ButtonVariant } from './button-classes'

export interface CopyButtonProps {
  value: string
  label?: string
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
}

/** Copies `value` to the clipboard and confirms for two seconds. */
export function CopyButton({ value, label = 'Copy', variant = 'secondary', size = 'sm', className }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (state === 'idle') return
    const timer = setTimeout(() => setState('idle'), 2000)
    return () => clearTimeout(timer)
  }, [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setState('copied')
    } catch {
      setState('failed') // e.g. clipboard permission denied: the value is still visible to copy by hand
    }
  }

  return (
    <Button variant={variant} size={size} className={className} onClick={() => void copy()}>
      {state === 'copied' ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed' : label}</span>
    </Button>
  )
}
