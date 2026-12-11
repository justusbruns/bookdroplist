'use client'

import { STATUSES, STATUS_CLASS, STATUS_HINT, STATUS_LABEL, type Status } from '@/lib/status'
import { cn } from '@/lib/cn'

/** Chips to choose a list's default status */
export default function StatusPicker({
  value,
  onChange,
  options = STATUSES,
}: {
  value: Status
  onChange: (s: Status) => void
  options?: readonly Status[]
}) {
  return (
    <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {options.map((s) => {
        const active = s === value
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(s)}
            className={cn(
              'rounded-lg border bg-card px-3 py-2.5 text-left transition-colors',
              active ? cn('border-transparent ring-2', STATUS_CLASS[s].ring) : 'hover:bg-muted',
            )}
          >
            <span className="flex items-center gap-1.5 text-sm font-medium">
              <span className={cn('size-2 rounded-full', STATUS_CLASS[s].dot)} aria-hidden />
              {STATUS_LABEL[s]}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">{STATUS_HINT[s]}</span>
          </button>
        )
      })}
    </div>
  )
}
