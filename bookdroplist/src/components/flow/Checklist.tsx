'use client'

import { Pencil } from 'lucide-react'
import BookCover from '../BookCover'
import { CONFIDENT } from '@/lib/client'
import { cn } from '@/lib/cn'
import type { WorkCandidate } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    authorUnknown: 'Schrijver onbekend',
    unsure: 'niet zeker',
    read: 'Gelezen: ',
    otherBookFor: (title: string) => `Ander boek kiezen voor ${title}`,
    otherBook: 'Ander boek kiezen',
  },
  {
    authorUnknown: 'Author unknown',
    unsure: 'not sure',
    read: 'Read as: ',
    otherBookFor: (title: string) => `Choose a different book for ${title}`,
    otherBook: 'Choose a different book',
  },
)

export interface ChecklistItem extends WorkCandidate {
  key: string
  readTitle?: string
  readAuthor?: string
  confidence: number
  checked: boolean
  /** Read from the photo, still being matched to a book */
  pending?: boolean
  /** Ticked or unticked by hand: a late match leaves it alone */
  touched?: boolean
  /** Runs off the edge of the photo */
  cutOff?: boolean
  /** The web page it was found on, saved with the book */
  source?: { url: string; title: string | null }
}

/**
 * Recognised and added books, to tick off before the list is made. The whole
 * row toggles; the pencil is for the wrong book.
 */
export default function Checklist({
  items,
  onToggle,
  onEdit,
}: {
  items: ChecklistItem[]
  onToggle: (key: string) => void
  onEdit: (key: string) => void
}) {
  const t = useT(m)
  return (
    <ul className="mt-6 divide-y rounded-lg border bg-card">
      {items.map((item) => (
        <li key={item.key} className="flex items-center">
          <label className={cn('flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-3', !item.checked && 'opacity-50')}>
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => onToggle(item.key)}
              className="size-5 shrink-0 accent-primary"
            />
            {item.pending ? (
              <div className="aspect-[2/3] w-10 shrink-0 animate-pulse rounded-[2px_4px_4px_2px] bg-muted" />
            ) : (
              <BookCover title={item.title} author={item.author} coverUrl={item.coverUrl} flat className="w-10 shrink-0" />
            )}
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 font-medium leading-snug">{item.title}</span>
              <span className="line-clamp-1 text-sm text-muted-foreground">
                {item.author || (item.pending ? '' : t.authorUnknown)}
                {!item.pending && item.confidence < CONFIDENT && <span className="ml-2 text-xs text-warning">{t.unsure}</span>}
              </span>
              {item.readTitle && !item.pending && item.readTitle.toLowerCase() !== item.title.toLowerCase() && (
                <span className="line-clamp-1 text-xs text-muted-foreground">{t.read}{item.readTitle}</span>
              )}
            </span>
          </label>
          <button
            type="button"
            aria-label={t.otherBookFor(item.title)}
            title={t.otherBook}
            onClick={() => onEdit(item.key)}
            className="grid size-12 shrink-0 place-items-center text-muted-foreground hover:text-foreground active:bg-muted"
          >
            <Pencil className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  )
}
