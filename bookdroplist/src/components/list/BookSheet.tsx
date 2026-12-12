'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, Loader2, Trash2 } from 'lucide-react'
import BookCover from '../BookCover'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import Sheet from '../ui/Sheet'
import type { BookItem } from './ListBooks'
import { api, errorText } from '@/lib/client'
import { hostOf } from '@/lib/text'

/** One book, larger; who keeps the list, or added the book, can take it off */
export default function BookSheet({ entry, canRemove, onClose }: { entry: BookItem; canRemove: boolean; onClose: () => void }) {
  const router = useRouter()
  const [removing, setRemoving] = useState<'ask' | 'busy' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const about = useAbout(entry.bookId)
  const [more, setMore] = useState(false)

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

  return (
    <Sheet label={entry.title} onClose={onClose}>
      <div className="flex gap-4 pr-6">
        <BookCover title={entry.title} author={entry.author} coverUrl={entry.coverUrl} className="w-28 shrink-0" />
        <div className="min-w-0 pt-1">
          <h2 className="font-serif text-xl font-semibold leading-tight">{entry.title}</h2>
          {entry.author && <p className="mt-1 text-sm text-muted-foreground">{entry.author}</p>}
          {(entry.year || entry.publisher) && (
            <p className="mt-1 text-sm text-muted-foreground">{[entry.year, entry.publisher].filter(Boolean).join(' · ')}</p>
          )}
        </div>
      </div>

      {about === 'loading' ? (
        <div className="mt-5 space-y-2" aria-label="Beschrijving laden">
          {[100, 92, 80].map((w) => (
            <div key={w} className="h-3 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />
          ))}
        </div>
      ) : (
        about && (
          <div className="mt-5">
            <p className={`whitespace-pre-line text-sm leading-relaxed ${more ? '' : 'line-clamp-5'}`}>{about.text}</p>
            <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
              {about.text.length > 280 && (
                <button type="button" onClick={() => setMore(!more)} className="font-medium text-primary hover:underline">
                  {more ? 'Minder' : 'Lees meer'}
                </button>
              )}
              {about.source && (
                <a href={about.source.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">
                  Bron: {about.source.name}
                </a>
              )}
            </div>
          </div>
        )
      )}

      <div className="mt-5 space-y-1.5 border-t pt-4 text-sm text-muted-foreground">
        <p>
          Toegevoegd
          {entry.addedBy && (
            <>
              {' door '}
              {entry.addedBy.handle && entry.addedBy.name !== 'jou' ? (
                <Link href={`/${entry.addedBy.handle}`} className="font-medium text-foreground hover:text-primary hover:underline">
                  {entry.addedBy.name}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{entry.addedBy.name}</span>
              )}
            </>
          )}
          {' op '}
          {new Date(entry.addedAt).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        {entry.source && (
          <a
            href={entry.source.url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="flex items-center gap-1.5 hover:text-primary"
          >
            <ExternalLink className="size-3.5 shrink-0" />
            <span className="shrink-0">Gevonden in</span>
            <span className="min-w-0 truncate font-medium text-foreground underline decoration-border underline-offset-2">
              {entry.source.title ?? hostOf(entry.source.url)}
            </span>
            {entry.source.title && <span className="shrink-0 opacity-70">· {hostOf(entry.source.url)}</span>}
          </a>
        )}
      </div>

      {error && <Alert className="mt-4">{error}</Alert>}

      {canRemove && (
        <div className="mt-4 border-t pt-4">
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

interface About {
  text: string
  source: { name: string; url: string } | null
}

/** The book's description, fetched when the sheet opens; null when there is none */
function useAbout(bookId: string): About | null | 'loading' {
  const [state, setState] = useState<{ id: string; about: About | null } | null>(null)
  useEffect(() => {
    let live = true
    fetch(`/api/books/${bookId}/about`)
      .then((r) => (r.ok ? r.json() : { about: null }))
      .catch(() => ({ about: null }))
      .then((d: { about: About | null }) => live && setState({ id: bookId, about: d.about }))
    return () => {
      live = false
    }
  }, [bookId])
  return state?.id === bookId ? state.about : 'loading'
}
