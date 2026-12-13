'use client'

import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import BookCover from '../../BookCover'
import { Section, type SaveState } from '../../ui/Settings'
import type { EditorEntry } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useLocale } from '../../i18n/LocaleProvider'

const m = messages(
  {
    remove: (title: string) => `Verwijder ${title}`,
    up: (title: string) => `${title} omhoog`,
    down: (title: string) => `${title} omlaag`,
    sort: 'Sorteer…',
    books: 'Boeken',
    byTitle: 'Titel',
    byAuthor: 'Schrijver',
    newest: 'Nieuwste eerst',
    oldest: 'Oudste eerst',
  },
  {
    remove: (title: string) => `Remove ${title}`,
    up: (title: string) => `Move ${title} up`,
    down: (title: string) => `Move ${title} down`,
    sort: 'Sort…',
    books: 'Books',
    byTitle: 'Title',
    byAuthor: 'Author',
    newest: 'Newest first',
    oldest: 'Oldest first',
  },
)

type Sort = 'title' | 'author' | 'newest' | 'oldest'

/** Surname first for sorting: "Daniel Kahneman" → "kahneman daniel" */
const surnameKey = (author: string) => {
  const words = author.trim().split(/\s+/)
  return `${words.at(-1) ?? ''} ${words.slice(0, -1).join(' ')}`.toLowerCase()
}

export function sorted(entries: EditorEntry[], by: Sort, locale: string): EditorEntry[] {
  const cmp = new Intl.Collator(locale, { sensitivity: 'base', numeric: true }).compare
  const list = [...entries]
  if (by === 'title') list.sort((a, b) => cmp(a.title.replace(/^(de|het|een|the|a|an)\s+/i, ''), b.title.replace(/^(de|het|een|the|a|an)\s+/i, '')))
  if (by === 'author') list.sort((a, b) => cmp(surnameKey(a.author), surnameKey(b.author)) || cmp(a.title, b.title))
  if (by === 'newest') list.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  if (by === 'oldest') list.sort((a, b) => a.addedAt.localeCompare(b.addedAt))
  return list
}

/** The books on the list, in their order: move one up or down, sort them all, or remove one */
export default function EntryList({
  entries,
  onRemove,
  onReorder,
  state,
}: {
  entries: EditorEntry[]
  /** Saving the order or a removal */
  state: SaveState
  onRemove: (id: string) => void
  onReorder: (entries: EditorEntry[]) => void
}) {
  const locale = useLocale()
  const t = m[locale]

  function move(i: number, by: -1 | 1) {
    const next = [...entries]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    onReorder(next)
  }

  const sorts: [Sort, string][] = [
    ['title', t.byTitle],
    ['author', t.byAuthor],
    ['newest', t.newest],
    ['oldest', t.oldest],
  ]
  const arrow = 'rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent'

  const sortMenu =
    entries.length > 1 ? (
      <select
        aria-label={t.sort}
        value=""
        onChange={(e) => e.target.value && onReorder(sorted(entries, e.target.value as Sort, locale))}
        className="h-8 rounded-md border border-input bg-background px-2 text-sm"
      >
        <option value="">{t.sort}</option>
        {sorts.map(([by, label]) => (
          <option key={by} value={by}>{label}</option>
        ))}
      </select>
    ) : null

  return (
    <Section title={`${t.books} (${entries.length})`} state={state} action={sortMenu}>
      {entries.map((e, i) => (
        <div key={e.id} className="flex items-center gap-3 px-3 py-2.5">
          <BookCover title={e.title} author={e.author} coverUrl={e.coverUrl} flat className="w-9 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-1 text-sm font-medium">{e.title}</p>
            <p className="line-clamp-1 text-xs text-muted-foreground">{e.author}</p>
          </div>
          <div className="flex shrink-0 items-center">
            <button type="button" aria-label={t.up(e.title)} disabled={i === 0} onClick={() => move(i, -1)} className={arrow}>
              <ArrowUp className="size-4" />
            </button>
            <button type="button" aria-label={t.down(e.title)} disabled={i === entries.length - 1} onClick={() => move(i, 1)} className={arrow}>
              <ArrowDown className="size-4" />
            </button>
            <button
              type="button"
              aria-label={t.remove(e.title)}
              onClick={() => onRemove(e.id)}
              className="ml-1 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      ))}
    </Section>
  )
}
