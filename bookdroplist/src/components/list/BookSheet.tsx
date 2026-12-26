'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, Library, Loader2, Trash2 } from 'lucide-react'
import BookCover from '../BookCover'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import Sheet from '../ui/Sheet'
import SaveToList, { type MyList } from './SaveToList'
import { NoteAction, NoteBox } from './EntryNote'
import { CoverUpload } from './CoverUpload'
import { LinkAction, LinkBox } from './EntryLink'
import { ActionList, ActionRow } from '../ui/ActionList'
import type { BookItem } from './ListBooks'
import { api, errorText } from '@/lib/client'
import { hostOf } from '@/lib/text'
import { DATE_LOCALE, messages } from '@/lib/i18n'
import { useLocale } from '../i18n/LocaleProvider'

const m = messages(
  {
    removeFailed: 'Weghalen lukte niet',
    loadingAbout: 'Beschrijving laden',
    less: 'Minder',
    readMore: 'Lees meer',
    source: (name: string) => `Bron: ${name}`,
    added: 'Toegevoegd',
    by: ' door ',
    on: ' op ',
    you: 'jou',
    foundIn: 'Gevonden in',
    askRemove: 'Uit deze lijst halen?',
    no: 'Nee',
    remove: 'Weghalen',
    removeFromList: 'Uit deze lijst halen',
    alsoOn: (n: number): string => (n === 1 ? 'Ook op je lijst ' : 'Ook op je lijsten '),
    and: ' en ',
  },
  {
    removeFailed: 'Couldn’t remove it',
    loadingAbout: 'Loading description',
    less: 'Less',
    readMore: 'Read more',
    source: (name: string) => `Source: ${name}`,
    added: 'Added',
    by: ' by ',
    on: ' on ',
    you: 'you',
    foundIn: 'Found in',
    askRemove: 'Take it off this list?',
    no: 'No',
    remove: 'Remove',
    removeFromList: 'Take off this list',
    alsoOn: (n: number) => (n === 1 ? 'Also on your list ' : 'Also on your lists '),
    and: ' and ',
  },
)

/** One book, larger; who keeps the list, or added the book, can take it off */
export default function BookSheet({ entry, canRemove, canManage, slug, signedIn, onClose }: {
  entry: BookItem
  canRemove: boolean
  /** Owner or member: notes and moving */
  canManage: boolean
  /** The list this book is shown on */
  slug: string
  signedIn: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const [removing, setRemoving] = useState<'ask' | 'busy' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const locale = useLocale()
  const about = useAbout(entry.bookId, locale)
  const mine = useMyLists(entry.bookId, signedIn)
  const alsoOn = (mine ?? []).filter((l) => l.has && l.slug !== slug)
  const [more, setMore] = useState(false)
  const [note, setNote] = useState(entry.note)
  const [coverUrl, setCoverUrl] = useState(entry.coverUrl)
  const [link, setLink] = useState(entry.link)
  const t = m[locale]
  // The names come from the server in Dutch: "jou" for yourself, "iemand" for no name
  const addedByName = entry.mine ? t.you : entry.addedBy?.name

  async function remove() {
    setRemoving('busy')
    setError(null)
    try {
      await api(`/api/entries/${entry.id}`, { method: 'DELETE' })
      onClose()
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.removeFailed))
      setRemoving(null)
    }
  }

  return (
    <Sheet label={entry.title} onClose={onClose}>
      <div className="flex gap-4 pr-6">
        <BookCover key={coverUrl} title={entry.title} author={entry.author} coverUrl={coverUrl} className="w-28 shrink-0" />
        <div className="min-w-0 pt-1">
          <h2 className="font-serif text-xl font-semibold leading-tight">{entry.title}</h2>
          {entry.author && <p className="mt-1 text-sm text-muted-foreground">{entry.author}</p>}
          {(entry.year || entry.publisher) && (
            <p className="mt-1 text-sm text-muted-foreground">{[entry.year, entry.publisher].filter(Boolean).join(' · ')}</p>
          )}
        </div>
      </div>

      {about === 'loading' ? (
        <div className="mt-5 space-y-2" aria-label={t.loadingAbout}>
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
                  {more ? t.less : t.readMore}
                </button>
              )}
              {about.source && (
                <a href={about.source.url} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">
                  {t.source(about.source.name)}
                </a>
              )}
            </div>
          </div>
        )
      )}

      <div className="mt-5 space-y-1.5 border-t pt-4 text-sm text-muted-foreground">
        <p>
          {t.added}
          {entry.addedBy && (
            <>
              {t.by}
              {entry.addedBy.handle && !entry.mine ? (
                <Link href={`/${entry.addedBy.handle}`} className="font-medium text-foreground hover:text-primary hover:underline">
                  {entry.addedBy.name}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{addedByName}</span>
              )}
            </>
          )}
          {t.on}
          {new Date(entry.addedAt).toLocaleDateString(DATE_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        {alsoOn.length > 0 && (
          <p className="flex items-start gap-1.5">
            <Library className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {t.alsoOn(alsoOn.length)}
              {alsoOn.map((l, i) => (
                <span key={l.slug}>
                  {i > 0 && (i === alsoOn.length - 1 ? t.and : ', ')}
                  <Link href={`/l/${l.slug}`} className="font-medium text-foreground hover:text-primary hover:underline">
                    {l.title}
                  </Link>
                </span>
              ))}
            </span>
          </p>
        )}
        {entry.source && (
          <a
            href={entry.source.url}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="flex items-center gap-1.5 hover:text-primary"
          >
            <ExternalLink className="size-3.5 shrink-0" />
            <span className="shrink-0">{t.foundIn}</span>
            <span className="min-w-0 truncate font-medium text-foreground underline decoration-border underline-offset-2">
              {entry.source.title ?? hostOf(entry.source.url)}
            </span>
            {entry.source.title && <span className="shrink-0 opacity-70">· {hostOf(entry.source.url)}</span>}
          </a>
        )}
      </div>

      <NoteBox note={note} />
      <LinkBox link={link} />

      <ActionList className="mt-4">
        {canManage && <NoteAction entryId={entry.id} note={note} onSaved={setNote} />}
        {canManage && <LinkAction entryId={entry.id} link={link} onSaved={setLink} />}
        {canManage && (!coverUrl || isOwnCover(coverUrl)) && (
          <CoverUpload bookId={entry.bookId} hasCover={!!coverUrl} onUploaded={setCoverUrl} onError={setError} />
        )}
        <SaveToList bookIds={[entry.bookId]} currentSlug={slug} signedIn={signedIn} initialLists={mine} copy={canManage} />
        {canManage && (
          <SaveToList
            bookIds={[entry.bookId]}
            currentSlug={slug}
            signedIn={signedIn}
            initialLists={mine}
            move={{
              entryId: entry.id,
              onMoved: () => {
                onClose()
                router.refresh()
              },
            }}
          />
        )}
        {canRemove &&
          (removing ? (
            <div className="flex min-h-12 items-center gap-2 px-4 py-2">
              <p className="flex-1 text-sm font-medium">{t.askRemove}</p>
              <Button variant="ghost" size="sm" onClick={() => setRemoving(null)} disabled={removing === 'busy'}>
                {t.no}
              </Button>
              <Button variant="destructive" size="sm" onClick={remove} disabled={removing === 'busy'}>
                {removing === 'busy' ? <Loader2 className="animate-spin" /> : <Trash2 />} {t.remove}
              </Button>
            </div>
          ) : (
            <ActionRow tone="destructive" onClick={() => setRemoving('ask')}>
              <Trash2 /> {t.removeFromList}
            </ActionRow>
          ))}
      </ActionList>

      {error && <Alert className="mt-4">{error}</Alert>}
    </Sheet>
  )
}

/** A photo someone uploaded (only its uploader may replace it; the server checks who) */
const isOwnCover = (url: string) => url.includes('/storage/v1/object/public/covers/')

interface About {
  text: string
  source: { name: string; url: string } | null
}

/** The book's description, fetched when the sheet opens; null when there is none */
function useAbout(bookId: string, lang: string): About | null | 'loading' {
  const [state, setState] = useState<{ id: string; about: About | null } | null>(null)
  useEffect(() => {
    let live = true
    fetch(`/api/books/${bookId}/about?lang=${lang}`)
      .then((r) => (r.ok ? r.json() : { about: null }))
      .catch(() => ({ about: null }))
      .then((d: { about: About | null }) => live && setState({ id: bookId, about: d.about }))
    return () => {
      live = false
    }
  }, [bookId, lang])
  return state?.id === bookId ? state.about : 'loading'
}

/** My lists, each saying whether this book is on it; null until known or when signed out */
function useMyLists(bookId: string, signedIn: boolean): MyList[] | null {
  const [state, setState] = useState<{ id: string; lists: MyList[] } | null>(null)
  useEffect(() => {
    if (!signedIn) return
    let live = true
    fetch(`/api/me/lists?book=${bookId}`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((d: { lists: MyList[] } | null) => live && d && setState({ id: bookId, lists: d.lists }))
    return () => {
      live = false
    }
  }, [bookId, signedIn])
  return state?.id === bookId ? state.lists : null
}
