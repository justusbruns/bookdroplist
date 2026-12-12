'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages({ close: 'Sluiten' }, { close: 'Close' })

/** A panel over the page: from the bottom on phones, centred on larger screens. Escape closes it. */
export default function Sheet({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children: React.ReactNode
}) {
  const t = useT(m)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] sm:items-center"
      onClick={onClose}
      role="dialog"
      aria-modal
      aria-label={label}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-auto rounded-t-2xl bg-card p-5 shadow-xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.close}
          className="absolute right-3 top-3 rounded p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="size-5" />
        </button>
        {children}
      </div>
    </div>
  )
}
