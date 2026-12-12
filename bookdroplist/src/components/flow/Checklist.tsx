'use client'

import { X } from 'lucide-react'
import BookCover from '../BookCover'
import { CONFIDENT } from '@/lib/client'
import { cn } from '@/lib/cn'
import type { WorkCandidate } from '@/lib/types'

export interface ChecklistItem extends WorkCandidate {
  key: string
  readTitle?: string
  confidence: number
  checked: boolean
}

/** Recognised and added books, to tick off before the list is made */
export default function Checklist({
  items,
  onToggle,
  onRemove,
}: {
  items: ChecklistItem[]
  onToggle: (key: string) => void
  onRemove: (key: string) => void
}) {
  return (
    <ul className="mt-6 divide-y rounded-lg border bg-card">
      {items.map((item) => (
        <li key={item.key}>
          <label className={cn('flex cursor-pointer items-center gap-3 px-3 py-2.5', !item.checked && 'opacity-50')}>
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => onToggle(item.key)}
              className="size-5 shrink-0 accent-primary"
            />
            <BookCover title={item.title} author={item.author} coverUrl={item.coverUrl} flat className="w-10 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-1 font-medium">{item.title}</span>
              <span className="line-clamp-1 text-sm text-muted-foreground">
                {item.author || 'Schrijver onbekend'}
                {item.confidence < CONFIDENT && <span className="ml-2 text-xs text-warning">niet zeker</span>}
              </span>
              {item.readTitle && item.readTitle.toLowerCase() !== item.title.toLowerCase() && (
                <span className="line-clamp-1 text-xs text-muted-foreground">Gelezen: {item.readTitle}</span>
              )}
            </span>
            <button
              type="button"
              aria-label={`Verwijder ${item.title}`}
              onClick={(e) => {
                e.preventDefault()
                onRemove(item.key)
              }}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </label>
        </li>
      ))}
    </ul>
  )
}
