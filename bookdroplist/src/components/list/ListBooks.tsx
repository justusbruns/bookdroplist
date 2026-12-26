'use client'

import { useState } from 'react'
import { Link2 } from 'lucide-react'
import { hostOf } from '@/lib/text'
import BookCover from '../BookCover'
import BookSheet from './BookSheet'
import QuickAdd from './QuickAdd'

export interface BookItem {
  id: string
  bookId: string
  title: string
  author: string
  coverUrl: string | null
  year: number | null
  publisher: string | null
  addedAt: string
  addedBy: { name: string; handle: string | null } | null
  source: { url: string; title: string | null } | null
  mine: boolean
  note: string | null
  link: { url: string; title: string | null } | null
}

/**
 * The covers grid of a list, with a sheet per book. Whoever may add books
 * gets an empty book with a plus at the end to add one quickly.
 */
export default function ListBooks({ slug, entries, canAdd, canManage, signedIn }: {
  slug: string
  entries: BookItem[]
  canAdd: boolean
  /** Owner or member: may take off any book */
  canManage: boolean
  signedIn: boolean
}) {
  const [open, setOpen] = useState<BookItem | null>(null)

  return (
    <>
      <ul className="book-grid">
        {entries.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => setOpen(e)} className="group block w-full text-left">
              <BookCover title={e.title} author={e.author} coverUrl={e.coverUrl} shelf />
              <p className="mt-3 line-clamp-2 text-sm font-medium leading-snug group-hover:text-primary">{e.title}</p>
              {e.author && <p className="line-clamp-1 text-xs text-muted-foreground">{e.author}</p>}
              {e.note && <p className="mt-1 line-clamp-2 text-xs italic text-primary">“{e.note}”</p>}
              {e.link && (
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <Link2 className="size-3 shrink-0" />
                  <span className="truncate">{hostOf(e.link.url)}</span>
                </p>
              )}
            </button>
          </li>
        ))}
        {canAdd && (
          <li>
            <QuickAdd slug={slug} />
          </li>
        )}
      </ul>
      {open && <BookSheet key={open.id} entry={open} canRemove={canManage || open.mine} canManage={canManage} slug={slug} signedIn={signedIn} onClose={() => setOpen(null)} />}
    </>
  )
}
