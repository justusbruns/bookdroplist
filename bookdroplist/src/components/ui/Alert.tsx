'use client'

import { X } from 'lucide-react'
import { cn } from '@/lib/cn'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages({ close: 'Sluiten' }, { close: 'Close' })

/** A message bar: an error, or a notice after something worked */
export default function Alert({
  tone = 'error',
  onClose,
  className,
  children,
}: {
  tone?: 'error' | 'notice'
  onClose?: () => void
  className?: string
  children: React.ReactNode
}) {
  const t = useT(m)
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-center justify-between gap-3 rounded-md p-3 text-sm',
        tone === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-secondary text-secondary-foreground',
        className,
      )}
    >
      <p>{children}</p>
      {onClose && (
        <button type="button" onClick={onClose} aria-label={t.close} className="shrink-0">
          <X className="size-4" />
        </button>
      )}
    </div>
  )
}
