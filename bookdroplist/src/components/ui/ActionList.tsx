import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/**
 * A stack of actions that all look the same: one bordered block, one row per
 * action, icon on the left. A row can open in place (a form, a picker).
 */
export function ActionList({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('divide-y divide-border overflow-hidden rounded-xl border border-border', className)}>{children}</div>
}

type Tone = 'default' | 'destructive'

export function actionRowClass(tone: Tone = 'default', className?: string) {
  return cn(
    'flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm font-medium transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
    tone === 'destructive' ? 'text-destructive [&_svg]:text-destructive' : '[&_svg]:text-primary',
    className,
  )
}

export function ActionRow({ tone, className, type = 'button', ...props }: ComponentProps<'button'> & { tone?: Tone }) {
  return <button type={type} className={actionRowClass(tone, className)} {...props} />
}

export function ActionLink({ tone, className, ...props }: ComponentProps<typeof Link> & { tone?: Tone }) {
  return <Link className={actionRowClass(tone, className)} {...props} />
}
