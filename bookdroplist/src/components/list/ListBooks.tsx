'use client'

import { useState } from 'react'
import BookCover from '../BookCover'
import StatusBadge from '../StatusBadge'
import BookSheet from './BookSheet'
import type { Status } from '@/lib/status'

export interface BookItem {
  id: string
  bookId: string
  title: string
  author: string
  coverUrl: string | null
  year: number | null
  description: string | null
  status: Status
  price: number | null
}

/** The covers grid of a list, with a detail sheet per book */
export default function ListBooks({
  entries,
  defaultStatus,
  isOwner,
  signedIn,
  loginPath,
}: {
  entries: BookItem[]
  defaultStatus: Status
  isOwner: boolean
  signedIn: boolean
  loginPath: string
}) {
  const [open, setOpen] = useState<BookItem | null>(null)

  return (
    <>
      <ul className="book-grid">
        {entries.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => setOpen(e)} className="group block w-full text-left">
              <BookCover title={e.title} author={e.author} coverUrl={e.coverUrl} />
              <p className="mt-3 line-clamp-2 text-sm font-medium leading-snug group-hover:text-primary">{e.title}</p>
              {e.author && <p className="line-clamp-1 text-xs text-muted-foreground">{e.author}</p>}
              {(e.status !== defaultStatus || e.status === 'sell') && (
                <StatusBadge status={e.status} price={e.price} className="mt-1.5" />
              )}
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <BookSheet entry={open} isOwner={isOwner} signedIn={signedIn} loginPath={loginPath} onClose={() => setOpen(null)} />
      )}
    </>
  )
}
