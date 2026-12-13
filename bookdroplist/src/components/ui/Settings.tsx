'use client'

import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  { saving: 'Opslaan…', saved: 'Opgeslagen', error: 'Opslaan lukte niet' },
  { saving: 'Saving…', saved: 'Saved', error: 'Saving failed' },
)

export type SaveState = 'idle' | 'saving' | 'saved' | { error: string }

/**
 * Everything on a settings page saves by itself: run() shows "Saving…",
 * then "Saved" for a moment, or the error, next to the section's title.
 */
export function useSave() {
  const t = useT(m)
  const [state, setState] = useState<SaveState>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const run = useCallback(
    async <T,>(go: () => Promise<T>): Promise<T | undefined> => {
      if (timer.current) clearTimeout(timer.current)
      setState('saving')
      try {
        const result = await go()
        setState('saved')
        timer.current = setTimeout(() => setState('idle'), 2000)
        return result
      } catch (err) {
        setState({ error: errorText(err, t.error) })
        return undefined
      }
    },
    [t.error],
  )
  return { state, run }
}

/** A titled block of settings in one bordered card */
export function Section({ title, state = 'idle', action, children, className }: {
  title: ReactNode
  state?: SaveState
  /** Something on the right of the title, e.g. a sort menu */
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  const t = useT(m)
  return (
    <section className={className}>
      <div className="mb-2 flex min-h-8 items-center gap-3">
        <h2 className="flex-1 text-base font-semibold">{title}</h2>
        <span aria-live="polite" className="text-xs text-muted-foreground">
          {state === 'saving' && (
            <span className="inline-flex items-center gap-1">
              <Loader2 className="size-3.5 animate-spin" /> {t.saving}
            </span>
          )}
          {state === 'saved' && (
            <span className="inline-flex items-center gap-1 text-success">
              <Check className="size-3.5" /> {t.saved}
            </span>
          )}
        </span>
        {action}
      </div>
      <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">{children}</div>
      {typeof state === 'object' && <p className="mt-2 text-sm text-destructive">{state.error}</p>}
    </section>
  )
}

/** One setting: what it is, a short hint, and its control on the right */
export function SettingRow({ label, hint, control, children, htmlFor }: {
  label: ReactNode
  hint?: ReactNode
  control?: ReactNode
  /** More, under the label: opens when the setting is on */
  children?: ReactNode
  /** The control's id, so the label toggles it */
  htmlFor?: string
}) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          {htmlFor ? (
            <label htmlFor={htmlFor} className="block cursor-pointer text-sm font-medium">{label}</label>
          ) : (
            <p className="text-sm font-medium">{label}</p>
          )}
          {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
        </div>
        {control && <div className="shrink-0">{control}</div>}
      </div>
      {children}
    </div>
  )
}

/** An on/off switch */
export function Switch({ id, checked, onChange, disabled, label }: {
  id?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** For screen readers when there is no visible label */
  label?: string
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-input',
      )}
    >
      <span className={cn('inline-block size-6 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
    </button>
  )
}
