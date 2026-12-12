'use client'

import { Trash2 } from 'lucide-react'
import BookCover from '../../BookCover'
import { bookCount } from '@/lib/text'
import type { EditorEntry } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useLocale } from '../../i18n/LocaleProvider'

const m = messages(
  { remove: (title: string) => `Verwijder ${title}` },
  { remove: (title: string) => `Remove ${title}` },
)

/** The books on the list, each with a remove button */
export default function EntryList({ entries, onRemove }: { entries: EditorEntry[]; onRemove: (id: string) => void }) {
  const locale = useLocale()
  const t = m[locale]
  return (
    <section>
      <h2 className="section-title">{bookCount(entries.length, locale)}</h2>
      <ul className="mt-3 divide-y rounded-lg border bg-card">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
            <BookCover title={e.title} author={e.author} coverUrl={e.coverUrl} flat className="w-9 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-medium">{e.title}</p>
              <p className="line-clamp-1 text-xs text-muted-foreground">{e.author}</p>
            </div>
            <button
              type="button"
              aria-label={t.remove(e.title)}
              onClick={() => onRemove(e.id)}
              className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
