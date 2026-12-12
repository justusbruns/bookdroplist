'use client'

import { DESCRIPTION_MAX } from '@/lib/types'
import { cn } from '@/lib/cn'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  { placeholder: 'Waar gaat deze lijst over? Bijvoorbeeld: wat ik moet lezen over klimaat' },
  { placeholder: 'What is this list about? For example: what I should read about the climate' },
)

/** The short description of a list, at most 140 characters, with a counter */
export default function DescriptionInput({ id, value, onChange, className }: {
  id: string
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  const t = useT(m)
  const left = DESCRIPTION_MAX - value.length
  return (
    <div className={cn('relative', className)}>
      <textarea
        id={id}
        value={value}
        // One line of text: no line breaks
        onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, ' '))}
        className="input h-auto resize-none py-2 pr-12"
        rows={2}
        maxLength={DESCRIPTION_MAX}
        placeholder={t.placeholder}
        aria-describedby={`${id}-count`}
      />
      <span
        id={`${id}-count`}
        className={cn('pointer-events-none absolute bottom-2 right-3 text-xs tabular-nums', left < 15 ? 'text-primary' : 'text-muted-foreground')}
        aria-live="polite"
      >
        {left}
      </span>
    </div>
  )
}
