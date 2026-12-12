'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BookmarkPlus, Check, Heart, Loader2, MessageCircle, X } from 'lucide-react'
import BookCover from '../BookCover'
import StatusBadge from '../StatusBadge'
import { Button } from '../ui/Button'
import { REQUESTABLE, type Status } from '@/lib/status'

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

function BookSheet({ entry, isOwner, signedIn, loginPath, onClose }: {
  entry: BookItem
  isOwner: boolean
  signedIn: boolean
  loginPath: string
  onClose: () => void
}) {
  const [added, setAdded] = useState<null | { kind: 'have' | 'want'; slug: string }>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestable = !isOwner && REQUESTABLE.includes(entry.status)

  async function quickAdd(kind: 'have' | 'want') {
    setBusy(kind)
    setError(null)
    try {
      const res = await fetch('/api/me/quick-add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId: entry.bookId, kind }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setAdded({ kind, slug: data.slug })
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Dat lukte niet')
    } finally {
      setBusy(null)
    }
  }

  async function request() {
    setBusy('ask')
    setError(null)
    try {
      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entryId: entry.id, message }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setSent(true)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Versturen lukte niet')
    } finally {
      setBusy(null)
    }
  }

  const defaultAsk =
    entry.status === 'lend' ? 'Mag ik dit boek lenen?' : entry.status === 'sell' ? 'Ik wil dit boek graag kopen.' : 'Ik kom dit boek graag ophalen.'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 backdrop-blur-[2px] sm:items-center" onClick={onClose} role="dialog" aria-modal aria-label={entry.title}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-t-2xl bg-card p-5 shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex gap-4">
          <BookCover title={entry.title} author={entry.author} coverUrl={entry.coverUrl} className="w-28 shrink-0" />
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onClose} aria-label="Sluiten" className="float-right -mr-1 -mt-1 rounded p-1 text-muted-foreground hover:bg-muted">
              <X className="size-5" />
            </button>
            <h2 className="font-serif text-xl font-semibold leading-tight">{entry.title}</h2>
            {entry.author && <p className="mt-1 text-sm text-muted-foreground">{entry.author}</p>}
            {entry.year && <p className="text-xs text-muted-foreground">{entry.year}</p>}
            <StatusBadge status={entry.status} price={entry.price} className="mt-3" />
          </div>
        </div>
        {entry.description && <p className="mt-4 line-clamp-6 text-sm text-foreground/80">{entry.description}</p>}

        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

        {!signedIn ? (
          <div className="mt-5 rounded-lg bg-secondary p-4 text-sm">
            <p>Log in om dit boek te bewaren{requestable ? ' of aan te vragen' : ''}.</p>
            <Link href={loginPath} className="mt-2 inline-block font-medium text-primary hover:underline">Inloggen</Link>
          </div>
        ) : (
          <>
            {requestable && (
              <div className="mt-5">
                {sent ? (
                  <p className="flex items-center gap-2 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
                    <Check className="size-4" /> Je vraag staat bij de eigenaar.
                  </p>
                ) : asking ? (
                  <div className="space-y-2">
                    <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={500} className="input h-auto py-2" placeholder={defaultAsk} autoFocus />
                    <p className="text-xs text-muted-foreground">De eigenaar ziet je bericht en je e-mailadres, en neemt contact met je op.</p>
                    <Button className="w-full" onClick={request} disabled={busy === 'ask' || !message.trim()}>
                      {busy === 'ask' ? <Loader2 className="animate-spin" /> : <MessageCircle />} Verstuur
                    </Button>
                  </div>
                ) : (
                  <Button size="lg" className="w-full" onClick={() => { setAsking(true); setMessage(defaultAsk) }}>
                    <MessageCircle /> Vraag aan
                  </Button>
                )}
              </div>
            )}
            {added ? (
              <p className="mt-3 flex items-center gap-2 text-sm">
                <Check className="size-4 text-success" /> Toegevoegd aan{' '}
                <Link href={`/l/${added.slug}`} className="font-medium text-primary hover:underline">
                  {added.kind === 'have' ? 'Heb ik' : 'Gezocht'}
                </Link>
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => quickAdd('have')} disabled={!!busy}>
                  {busy === 'have' ? <Loader2 className="animate-spin" /> : <BookmarkPlus />} Heb ik
                </Button>
                <Button variant="outline" onClick={() => quickAdd('want')} disabled={!!busy}>
                  {busy === 'want' ? <Loader2 className="animate-spin" /> : <Heart />} Wil ik
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
