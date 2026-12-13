'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRightLeft, BookmarkPlus, Check, ChevronUp, Loader2, Plus } from 'lucide-react'
import { Button } from '../ui/Button'
import { ActionLink, ActionRow, actionRowClass } from '../ui/ActionList'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'
import { cn } from '@/lib/cn'

const m = messages(
  {
    save: 'Bewaar op een lijst',
    login: 'Log in om dit boek te bewaren',
    loading: 'Je lijsten laden',
    thisList: 'deze lijst',
    newList: 'Nieuwe lijst',
    namePlaceholder: 'Naam, bijvoorbeeld Wil ik lezen',
    create: 'Maak',
    saved: 'Bewaard',
    already: 'Staat er al op',
    hasIt: 'staat er al op',
    view: 'Bekijk',
    books: (n: number) => (n === 1 ? '1 boek' : `${n} boeken`),
    failed: 'Bewaren lukte niet',
    move: 'Verplaats naar een andere lijst',
    moved: 'Verplaatst',
    saveAll: (n: number) => (n === 1 ? 'Bewaar dit boek op een lijst' : `Bewaar alle ${n} boeken op een lijst`),
    savedSome: (added: number, already: number) =>
      already ? `${added} bewaard, ${already} stonden er al` : `${added} bewaard`,
  },
  {
    save: 'Save to a list',
    login: 'Log in to save this book',
    loading: 'Loading your lists',
    thisList: 'this list',
    newList: 'New list',
    namePlaceholder: 'Name, for example Want to read',
    create: 'Create',
    saved: 'Saved',
    already: 'Already on it',
    hasIt: 'already on it',
    view: 'View',
    books: (n: number) => (n === 1 ? '1 book' : `${n} books`),
    failed: 'Saving failed',
    move: 'Move to another list',
    moved: 'Moved',
    saveAll: (n: number) => (n === 1 ? 'Save this book to a list' : `Save all ${n} books to a list`),
    savedSome: (added: number, already: number) =>
      already ? `${added} saved, ${already} already there` : `${added} saved`,
  },
)

export interface MyList {
  slug: string
  title: string
  bookCount: number
  /** With one book: it is on this list already */
  has?: boolean
}

type Done = Record<string, 'busy' | 'saved' | 'already' | { added: number; already: number }>

/**
 * Put books on one of my lists, or on a new one: one book from any list, a
 * whole list at once, or (move) a book off this list onto another.
 */
export default function SaveToList({
  bookIds,
  currentSlug,
  signedIn,
  move,
  defaultName = '',
  startOpen = false,
  initialLists = null,
}: {
  bookIds: string[]
  currentSlug: string
  signedIn: boolean
  /** Move instead of save: the entry on this list goes once the book is on the other */
  move?: { entryId: string; onMoved: () => void }
  /** For a new list: the name to start from */
  defaultName?: string
  startOpen?: boolean
  /** My lists, when already fetched */
  initialLists?: MyList[] | null
}) {
  const t = useT(m)
  const many = bookIds.length > 1
  const oneBook = bookIds.length === 1 ? bookIds[0] : null
  const label = move ? t.move : many ? t.saveAll(bookIds.length) : t.save
  const path = usePathname()
  const [open, setOpen] = useState(startOpen)
  const [fetched, setLists] = useState<MyList[] | null>(null)
  const lists = fetched ?? initialLists
  const [done, setDone] = useState<Done>({})
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState(defaultName)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || lists || error) return
    api<{ lists: MyList[] }>(oneBook ? `/api/me/lists?book=${oneBook}` : '/api/me/lists')
      .then((d) => setLists(d.lists))
      .catch((err) => setError(errorText(err, t.failed)))
  }, [open, lists, error, oneBook, t.failed])

  if (!signedIn) {
    return (
      <ActionLink href={`/inloggen?next=${encodeURIComponent(path)}`}>
        <BookmarkPlus /> {t.login}
      </ActionLink>
    )
  }

  if (!open) {
    return (
      <ActionRow onClick={() => setOpen(true)} aria-expanded={false}>
        {move ? <ArrowRightLeft /> : <BookmarkPlus />} {label}
      </ActionRow>
    )
  }

  async function saveTo(slug: string) {
    setError(null)
    setDone((d) => ({ ...d, [slug]: 'busy' }))
    try {
      const r = await api<{ added: number; already: number }>(`/api/lists/${slug}/entries`, { method: 'POST', body: { bookIds } })
      if (move) {
        await api(`/api/entries/${move.entryId}`, { method: 'DELETE' })
        move.onMoved()
        return
      }
      setDone((d) => ({ ...d, [slug]: many ? r : r.added ? 'saved' : 'already' }))
    } catch (err) {
      setDone((d) => {
        const next = { ...d }
        delete next[slug]
        return next
      })
      setError(errorText(err, t.failed))
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setCreating(true)
    setError(null)
    try {
      const r = await api<{ slug: string; count: number }>('/api/lists', { method: 'POST', body: { title: name.trim(), bookIds } })
      if (move) {
        await api(`/api/entries/${move.entryId}`, { method: 'DELETE' })
        move.onMoved()
        return
      }
      setLists([{ slug: r.slug, title: name.trim(), bookCount: r.count }, ...(lists ?? [])])
      setDone((d) => ({ ...d, [r.slug]: many ? { added: r.count, already: 0 } : 'saved' }))
      setNaming(false)
      setName('')
    } catch (err) {
      setError(errorText(err, t.failed))
    } finally {
      setCreating(false)
    }
  }

  return (
    <div>
      {startOpen ? (
        <p className={actionRowClass('default', 'border-b border-border hover:bg-transparent')}>
          {move ? <ArrowRightLeft /> : <BookmarkPlus />} {label}
        </p>
      ) : (
        <ActionRow onClick={() => setOpen(false)} aria-expanded className="border-b border-border bg-muted/40">
          {move ? <ArrowRightLeft /> : <BookmarkPlus />} <span className="flex-1">{label}</span> <ChevronUp className="!text-muted-foreground" />
        </ActionRow>
      )}
      {!lists && !error ? (
        <p className="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> {t.loading}
        </p>
      ) : (
        <ul className="max-h-56 divide-y divide-border overflow-auto">
          {(lists ?? []).map((l) => {
            const here = l.slug === currentSlug
            // In save mode a list that has the book already shows so; moving
            // there still works (it only takes the book off this list)
            const state = done[l.slug] ?? (l.has && !move && !here ? 'already' : undefined)
            return (
              <li key={l.slug} className="flex min-h-11 items-center gap-2 py-2 pl-11 pr-4">
                <button
                  type="button"
                  disabled={here || !!state}
                  onClick={() => saveTo(l.slug)}
                  className={cn(
                    'flex min-w-0 flex-1 items-baseline gap-2 rounded text-left text-sm',
                    !here && !state && 'hover:text-primary',
                    here && 'text-muted-foreground',
                  )}
                >
                  <span className="truncate font-medium">{l.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{here ? t.thisList : l.has && move ? t.hasIt : t.books(l.bookCount)}</span>
                </button>
                {state === 'busy' && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                {state && state !== 'busy' && (
                  <span className="flex shrink-0 items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 text-success">
                      <Check className="size-3.5" />{' '}
                      {state === 'saved' ? t.saved : state === 'already' ? t.already : t.savedSome(state.added, state.already)}
                    </span>
                    <Link href={`/l/${l.slug}`} className="font-medium text-primary hover:underline">
                      {t.view}
                    </Link>
                  </span>
                )}
              </li>
            )
          })}
          <li className="flex min-h-11 items-center px-4 py-2">
            {naming ? (
              <form onSubmit={create} className="flex w-full gap-2 pl-7">
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  maxLength={120}
                  className="input h-9 flex-1 text-sm"
                />
                <Button type="submit" size="sm" disabled={creating || !name.trim()}>
                  {creating ? <Loader2 className="animate-spin" /> : null} {t.create}
                </Button>
              </form>
            ) : (
              <button type="button" onClick={() => setNaming(true)} className="inline-flex items-center gap-3 text-sm font-medium text-primary hover:underline">
                <Plus className="size-4" /> {t.newList}
              </button>
            )}
          </li>
        </ul>
      )}
      {error && <p className="border-t border-border px-4 py-2 text-sm text-destructive">{error}</p>}
    </div>
  )
}
