'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookmarkPlus, Check, Heart, Loader2, MessageCircle, Trash2 } from 'lucide-react'
import BookCover from '../BookCover'
import StatusBadge from '../StatusBadge'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import Sheet from '../ui/Sheet'
import type { BookItem } from './ListBooks'
import { api, errorText } from '@/lib/client'
import { REQUESTABLE, STATUS_LABEL, type Status } from '@/lib/status'
import type { AutoKind, BookDetails } from '@/lib/types'

const DEFAULT_ASK: Record<Status, string> = {
  have: 'Ik kom dit boek graag ophalen.',
  want: 'Ik kom dit boek graag ophalen.',
  lend: 'Mag ik dit boek lenen?',
  sell: 'Ik wil dit boek graag kopen.',
  give: 'Ik kom dit boek graag ophalen.',
}

/** Details of one book, with Vraag aan and Heb ik / Wil ik; whoever may edit the list can take it off */
export default function BookSheet({ entry, isOwner, canEdit, signedIn, loginPath, onClose }: {
  entry: BookItem
  isOwner: boolean
  canEdit: boolean
  signedIn: boolean
  loginPath: string
  onClose: () => void
}) {
  const router = useRouter()
  const [removing, setRemoving] = useState<'ask' | 'busy' | null>(null)
  const [added, setAdded] = useState<null | { kind: AutoKind; slug: string }>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestable = !isOwner && REQUESTABLE.includes(entry.status)
  // Genre and blurb load when the sheet opens; null while loading, false when unavailable
  const [details, setDetails] = useState<BookDetails | null | false>(null)

  useEffect(() => {
    const controller = new AbortController()
    api<BookDetails>(`/api/books/${entry.bookId}/details`, { signal: controller.signal }).then(setDetails, () => {
      if (!controller.signal.aborted) setDetails(false)
    })
    return () => controller.abort()
  }, [entry.bookId])

  /** Run a call with a busy marker and the error shown in the sheet */
  async function run(marker: string, fallback: string, fn: () => Promise<void>) {
    setBusy(marker)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorText(err, fallback))
    } finally {
      setBusy(null)
    }
  }

  const quickAdd = (kind: AutoKind) =>
    run(kind, 'Dat lukte niet', async () => {
      const { slug } = await api<{ slug: string }>('/api/me/quick-add', { method: 'POST', body: { bookId: entry.bookId, kind } })
      setAdded({ kind, slug })
    })

  const request = () =>
    run('ask', 'Versturen lukte niet', async () => {
      await api('/api/requests', { method: 'POST', body: { entryId: entry.id, message } })
      setSent(true)
    })

  async function remove() {
    setRemoving('busy')
    setError(null)
    try {
      await api(`/api/entries/${entry.id}`, { method: 'DELETE' })
      onClose()
      router.refresh()
    } catch (err) {
      setError(errorText(err, 'Weghalen lukte niet'))
      setRemoving(null)
    }
  }

  const defaultAsk = DEFAULT_ASK[entry.status]

  return (
    <Sheet label={entry.title} onClose={onClose}>
      <div className="flex gap-4">
        <BookCover title={entry.title} author={entry.author} coverUrl={entry.coverUrl} className="w-28 shrink-0" />
        <div className="min-w-0 flex-1 pr-6">
          <h2 className="font-serif text-xl font-semibold leading-tight">{entry.title}</h2>
          {entry.author && <p className="mt-1 text-sm text-muted-foreground">{entry.author}</p>}
          {(entry.year || (details && details.publisher)) && (
            <p className="text-xs text-muted-foreground">
              {[details && details.publisher, entry.year].filter(Boolean).join(' · ')}
            </p>
          )}
          <StatusBadge status={entry.status} price={entry.price} className="mt-3" />
        </div>
      </div>

      <About details={details} fallback={entry.description} />

      {error && <Alert className="mt-4">{error}</Alert>}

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
                {STATUS_LABEL[added.kind]}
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

      {canEdit && (
        <div className="mt-5 border-t pt-4">
          {removing ? (
            <div className="flex items-center gap-2">
              <p className="flex-1 text-sm">Uit deze lijst halen?</p>
              <Button variant="ghost" onClick={() => setRemoving(null)} disabled={removing === 'busy'}>
                Nee
              </Button>
              <Button variant="destructive" onClick={remove} disabled={removing === 'busy'}>
                {removing === 'busy' ? <Loader2 className="animate-spin" /> : <Trash2 />} Weghalen
              </Button>
            </div>
          ) : (
            <Button variant="ghost" className="w-full text-destructive hover:text-destructive" onClick={() => setRemoving('ask')}>
              <Trash2 /> Uit deze lijst halen
            </Button>
          )}
        </div>
      )}
    </Sheet>
  )
}

/** Genre chips and a short blurb with its source */
function About({ details, fallback }: { details: BookDetails | null | false; fallback: string | null }) {
  const [expanded, setExpanded] = useState(false)
  if (details === null && !fallback) {
    return (
      <div className="mt-4 space-y-2" aria-label="Informatie laden">
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
        <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
      </div>
    )
  }
  const tags = details ? [...details.genres, ...details.subjects] : []
  const blurb = details ? details.blurb : null
  const text = blurb?.text ?? fallback
  return (
    <>
      {tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={details && details.genres.length ? 'Genre' : 'Onderwerpen'}>
          {tags.map((t) => (
            <li key={t} className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">{t}</li>
          ))}
        </ul>
      )}
      {text && (
        <div className="mt-3 text-sm leading-relaxed text-foreground/80">
          <p className={expanded ? undefined : 'line-clamp-5'}>{text}</p>
          {!expanded && text.length > 280 && (
            <button type="button" onClick={() => setExpanded(true)} className="mt-1 font-medium text-primary hover:underline">
              Lees meer
            </button>
          )}
        </div>
      )}
      {blurb?.source && blurb.url && (
        <p className="mt-1 text-xs text-muted-foreground">
          Bron:{' '}
          <a href={blurb.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-foreground">
            {blurb.source}
          </a>
        </p>
      )}
    </>
  )
}
