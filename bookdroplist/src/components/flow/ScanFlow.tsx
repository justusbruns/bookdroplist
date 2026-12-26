'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Camera, Check, ChevronDown, Loader2 } from 'lucide-react'
import CameraScanner, { type ScanResult } from './CameraScanner'
import LinkSheet from './LinkSheet'
import TypeSheet from './TypeSheet'
import { ADD_WAYS, type AddWay } from './addOptions'
import Checklist, { type ChecklistItem } from './Checklist'
import ReplaceBook from './ReplaceBook'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import BookSearch from '../BookSearch'
import { api, CONFIDENT, errorText, findIsbn, importLink, recognizePhotos } from '@/lib/client'
import { takePendingPhotos } from '@/lib/pendingPhotos'
import { cn } from '@/lib/cn'
import { bookCount } from '@/lib/text'
import type { RecognizeEvent, RecognizedBook, WorkCandidate } from '@/lib/types'
import DescriptionInput from '../list/DescriptionInput'
import { messages } from '@/lib/i18n'
import { useLocale } from '../i18n/LocaleProvider'

const m = messages(
  {
    newList: 'Nieuwe lijst',
    whereTo: 'Waar komen de boeken?',
    to: 'Naar',
    busyPhoto: 'Foto lezen…',
    busyLink: 'Pagina lezen…',
    busyTitles: 'Titels opzoeken…',
    shortShelf: 'Plank',
    shortCodes: 'Barcode',
    shortType: 'Typen',
    shortLink: 'Link',
    shortPhoto: "Foto's",
    addFailed: 'Toevoegen lukte niet',
    createFailed: 'De lijst kon niet worden gemaakt',
    title: 'Boeken toevoegen',
    subtitle: 'Kies hoe. Daarna vink je aan wat klopt.',
    privacy: "Foto's en teksten worden alleen gelezen, nooit bewaard.",
    readingLink: 'We halen de boeken uit de tekst. Bij een lang artikel duurt dat even.',
    readingTitles: 'We zoeken elke titel op, met omslag.',
    readingPhoto: 'Meestal binnen 10 seconden. Je kunt het lijstje alvast nakijken terwijl we de omslagen zoeken.',
    confirmReset: 'Alles wissen en opnieuw beginnen?',
    startOver: 'Begin opnieuw',
    found: (books: string) => `${books} gevonden`,
    findingCovers: 'Omslagen zoeken… Vink alvast uit wat niet klopt.',
    reviewHint: 'Vink uit wat niet klopt. Verkeerd boek? Tik op het potlood.',
    emptyHint: 'Zoek op titel, schrijver of ISBN, of kies hieronder een andere manier.',
    cutOff: 'Een paar boeken vallen deels buiten de foto. Maak ook een foto van die kant, dan lees ik ze helemaal.',
    addMore: 'Meer boeken toevoegen',
    missing: 'Mist er een boek?',
    notFound: (isbns: string) => `Niet gevonden: ${isbns}. Typ de titel hierboven om ze toe te voegen.`,
    whereThey: 'Waar komen ze?',
    listName: 'Naam van de nieuwe lijst',
    listNamePlaceholder: 'Mijn boeken',
    description: 'Korte beschrijving (optioneel)',
    adding: 'Toevoegen…',
    creating: 'Lijst maken…',
    putOn: (books: string, list: string | undefined) => `Zet ${books} op ${list}`,
    create: (books: string) => `Maak lijst met ${books}`,
  },
  {
    newList: 'New list',
    whereTo: 'Where do the books go?',
    to: 'To',
    busyPhoto: 'Reading the photo…',
    busyLink: 'Reading page…',
    busyTitles: 'Looking up titles…',
    shortShelf: 'Shelf',
    shortCodes: 'Barcode',
    shortType: 'Type',
    shortLink: 'Link',
    shortPhoto: 'Photos',
    addFailed: 'Adding failed',
    createFailed: 'The list could not be created',
    title: 'Add books',
    subtitle: 'Choose how. Then tick what is right.',
    privacy: 'Photos and texts are only read, never stored.',
    readingLink: 'We are getting the books out of the text. A long article takes a moment.',
    readingTitles: 'We are looking up each title, with its cover.',
    readingPhoto: 'Usually within 10 seconds. You can check the list while we look for the covers.',
    confirmReset: 'Clear everything and start over?',
    startOver: 'Start over',
    found: (books: string) => `${books} found`,
    findingCovers: 'Finding covers… Untick anything that is wrong in the meantime.',
    reviewHint: 'Untick anything that is wrong. Wrong book? Tap the pencil.',
    emptyHint: 'Search by title, author or ISBN, or choose another way below.',
    cutOff: 'A few books are partly outside the photo. Take a photo of that side too, and I will read them in full.',
    addMore: 'Add more books',
    missing: 'Missing a book?',
    notFound: (isbns: string) => `Not found: ${isbns}. Type the title above to add them.`,
    whereThey: 'Where do they go?',
    listName: 'Name of the new list',
    listNamePlaceholder: 'My books',
    description: 'Short description (optional)',
    adding: 'Adding…',
    creating: 'Creating list…',
    putOn: (books: string, list: string | undefined) => `Add ${books} to ${list}`,
    create: (books: string) => `Create list with ${books}`,
  },
)

type Step = 'pick' | 'reading' | 'review' | 'saving'

/** Add items that are not on the checklist yet: same key, or the same work */
function merge(prev: ChecklistItem[], add: ChecklistItem[]): ChecklistItem[] {
  const keys = new Set(prev.map((p) => p.key))
  const works = new Set(prev.flatMap((p) => (p.workId ? [p.workId] : [])))
  return [...prev, ...add.filter((a) => !keys.has(a.key) && !(a.workId && works.has(a.workId)))]
}

/** A matched book fills in its row, unless that work is on the list already */
function applyMatch(prev: ChecklistItem[], book: RecognizedBook): ChecklistItem[] {
  if (book.workId && prev.some((p) => p.key !== book.key && p.workId === book.workId)) {
    return prev.filter((p) => p.key !== book.key)
  }
  return prev.map((p) =>
    p.key === book.key
      ? { ...p, ...book, pending: false, checked: p.touched ? p.checked : book.confidence >= CONFIDENT }
      : p,
  )
}

export interface TargetList {
  slug: string
  title: string
}

/** Where the books go: a new list or one of mine. A native select, dressed as a pill. */
function TargetPicker({
  lists,
  value,
  onChange,
  className,
}: {
  lists: TargetList[]
  value: string
  onChange: (slug: string) => void
  className?: string
}) {
  const t = m[useLocale()]
  const name = lists.find((l) => l.slug === value)?.title ?? t.newList
  return (
    <label className={className}>
      <span className="sr-only">{t.whereTo}</span>
      <span aria-hidden className="pointer-events-none flex min-w-0 items-center gap-1">
        <span className="shrink-0 opacity-70">{t.to}</span>
        <span className="truncate font-medium">{name}</span>
        <ChevronDown className="size-4 shrink-0" />
      </span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        <option value="">{t.newList}</option>
        {lists.map((l) => (
          <option key={l.slug} value={l.slug}>{l.title}</option>
        ))}
      </select>
    </label>
  )
}

/**
 * Adding books, five ways: a photo of a shelf or stack (the camera, which also
 * catches barcodes), barcodes and QR codes, typed titles, a link or pasted text, a saved
 * photo. All end on one checklist, then a new list or one of mine.
 *
 * ?via=shelf|codes|type|link|photo opens a way at once (the plus menu); ?naar=<slug>
 * picks the list; ?url= / ?text= (sharing to the installed app) reads a link.
 */
export default function ScanFlow({ lists }: { lists: TargetList[] }) {
  const locale = useLocale()
  const t = m[locale]
  // Short names for the four ways, under the checklist
  const BUSY = { photo: t.busyPhoto, link: t.busyLink, titles: t.busyTitles } as const
  const SHORT: Record<AddWay, string> = { shelf: t.shortShelf, codes: t.shortCodes, type: t.shortType, link: t.shortLink, photo: t.shortPhoto }
  const router = useRouter()
  const params = useSearchParams()
  const pathname = usePathname()
  const libraryInput = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState(() => {
    const naar = params.get('naar')
    return lists.some((l) => l.slug === naar) ? naar! : ''
  })
  const [step, setStep] = useState<Step>('pick')
  const [items, setItems] = useState<ChecklistItem[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [camera, setCamera] = useState<'shelf' | 'codes' | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [typeOpen, setTypeOpen] = useState(false)
  const [unknownIsbns, setUnknownIsbns] = useState<string[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  // What is being read right now: a photo or a link
  const [busy, setBusy] = useState<'photo' | 'link' | 'titles' | null>(null)

  // A scanned ISBN: look it up and put it ticked on the checklist
  const onCode = useCallback(async (isbn: string): Promise<ScanResult> => {
    const work = await findIsbn(isbn)
    if (!work) {
      setUnknownIsbns((u) => (u.includes(isbn) ? u : [...u, isbn]))
      return { isbn, title: null }
    }
    setItems((prev) => merge(prev, [{ ...work, key: work.workId ?? `isbn:${isbn}`, confidence: 1, checked: true }]))
    return { isbn, title: work.title }
  }, [])

  // Photos and links alike: the checklist appears as soon as the books are read, matches fill it in
  const run = useCallback(
    async (what: 'photo' | 'link' | 'titles', go: (onEvent: (event: RecognizeEvent) => void) => Promise<unknown>): Promise<number | null> => {
      let count = 0
      // The page this link led to: each book read from it keeps it
      let source: ChecklistItem['source']
      setError(null)
      setBusy(what)
      setStep((s) => (s === 'review' ? s : 'reading'))
      try {
        await go((event) => {
          if (event.type === 'source') {
            const { title: name, url } = event
            if (name) setTitle((t) => t || name)
            if (url) source = { url, title: name }
          } else if (event.type === 'read') {
            count += event.books.length
            setItems((prev) =>
              merge(prev, event.books.map((b) => ({ ...b, source, pending: !b.workId, checked: b.confidence >= CONFIDENT }))),
            )
            // The checklist shows with the first book; the rest stream in below it
            setStep('review')
          } else if (event.type === 'match') {
            setItems((prev) => applyMatch(prev, event.book))
          } else if (event.type === 'reread') {
            // Still to be matched: shown as read, the match follows
            setItems((prev) =>
              prev.map((p) => (p.key === event.book.key ? { ...p, ...event.book, pending: true, checked: p.touched ? p.checked : event.book.confidence >= CONFIDENT } : p)),
            )
          }
        })
        setStep('review')
        return count
      } catch (err) {
        setError(errorText(err))
        setStep((s) => (s === 'reading' ? 'pick' : s))
        return null
      } finally {
        setBusy(null)
      }
    },
    [],
  )

  const read = useCallback(
    (files: FileList | File[] | null) => {
      if (!files?.length) return Promise.resolve(null)
      setPreview(URL.createObjectURL(files[0]))
      return run('photo', (onEvent) => recognizePhotos(files, onEvent))
    },
    [run],
  )
  const readPhotos = useCallback((files: File[]) => read(files), [read])

  const readLink = useCallback(
    (input: string) => {
      setLinkOpen(false)
      setCamera(null)
      setPreview(null)
      return run('link', (onEvent) => importLink(input, onEvent))
    },
    [run],
  )

  const readTitles = useCallback(
    (text: string) => {
      setTypeOpen(false)
      setPreview(null)
      return run('titles', (onEvent) => importLink(text, onEvent, { titles: true }))
    },
    [run],
  )

  // Opened from the plus menu (?via=…) or by sharing to the app (?url=, ?text=): act once, then tidy the address
  const asked = params.get('via') ?? params.get('camera') ?? (params.get('url') || params.get('text') ? 'share' : null)
  const [handled, setHandled] = useState<string | null>(null)
  const key = asked ? params.toString() : null
  if (key !== handled) {
    setHandled(key)
    if (asked === 'shelf' || asked === '1') setCamera('shelf')
    if (asked === 'codes') setCamera('codes')
    if (asked === 'link') setLinkOpen(true)
    if (asked === 'type') setTypeOpen(true)
  }
  useEffect(() => {
    if (!asked) return
    const act = () => {
      if (asked === 'photo') read(takePendingPhotos())
      if (asked === 'share') readLink(params.get('url') || params.get('text') || '')
    }
    act()
    router.replace(target ? `${pathname}?naar=${target}` : pathname, { scroll: false })
    // The address is read once per change of it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  function choose(way: AddWay) {
    setError(null)
    if (way === 'shelf' || way === 'codes') setCamera(way)
    else if (way === 'link') setLinkOpen(true)
    else if (way === 'type') setTypeOpen(true)
    else libraryInput.current?.click()
  }

  function addManual(w: WorkCandidate) {
    setItems((prev) => merge(prev, [{ ...w, key: w.workId ?? `m:${w.title.toLowerCase()}`, confidence: 1, checked: true }]))
    setStep('review')
  }

  const editItem = items.find((i) => i.key === editing)

  function replace(key: string, w: WorkCandidate) {
    setItems((prev) =>
      prev
        .filter((p) => p.key === key || !(w.workId && p.workId === w.workId))
        .map((p) => (p.key === key ? { ...p, ...w, confidence: 1, checked: true, touched: true, pending: false } : p)),
    )
    setEditing(null)
  }

  async function save() {
    const books = items.filter((i) => i.checked)
    if (!books.length) return
    setStep('saving')
    setError(null)
    const payload = books.map(({ workId, title, author, coverUrl, year, isbn, source }) => ({ workId, title, author, coverUrl, year, isbn, source }))
    // The server takes 200 books per request; a Goodreads export can be more
    const chunks = Array.from({ length: Math.ceil(payload.length / 200) }, (_, i) => payload.slice(i * 200, i * 200 + 200))
    try {
      let slug = target
      if (!slug) {
        slug = (
          await api<{ slug: string }>('/api/lists', {
            method: 'POST',
            body: { title: title.trim() || undefined, description, books: chunks.shift() },
          })
        ).slug
      }
      for (const chunk of chunks) {
        await api(`/api/lists/${slug}/entries`, { method: 'POST', body: { books: chunk } })
      }
      router.push(target ? `/l/${slug}` : `/l/${slug}?nieuw=1`)
      router.refresh()
    } catch (err) {
      setError(errorText(err, target ? t.addFailed : t.createFailed))
      setStep('review')
    }
  }

  // Inputs, camera and sheets stay mounted across steps
  const shared = (
    <>
      <input
        ref={libraryInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          read(Array.from(e.target.files ?? []).slice(0, 4))
          e.target.value = ''
        }}
      />
      {camera && (
        <CameraScanner
          onCode={onCode}
          onLink={readLink}
          onPhotos={camera === 'shelf' ? readPhotos : undefined}
          top={
            lists.length > 0 && (
              <TargetPicker
                lists={lists}
                value={target}
                onChange={setTarget}
                className="relative flex h-11 max-w-full items-center rounded-full bg-black/50 px-4 text-sm backdrop-blur"
              />
            )
          }
          onClose={() => {
            setCamera(null)
            setStep((s) => (s !== 'pick' || items.length || unknownIsbns.length ? (s === 'reading' ? s : 'review') : s))
          }}
        />
      )}
      {linkOpen && <LinkSheet onRead={readLink} onClose={() => setLinkOpen(false)} />}
      {typeOpen && <TypeSheet onPick={addManual} onTitles={readTitles} onClose={() => setTypeOpen(false)} />}
      {editItem && (
        <ReplaceBook
          item={editItem}
          onReplace={(w) => replace(editItem.key, w)}
          onRemove={() => {
            setItems((prev) => prev.filter((p) => p.key !== editItem.key))
            setEditing(null)
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )

  if (step === 'pick') {
    return (
      <div className="mx-auto max-w-xl">
        {shared}
        <div className="text-center">
          <h1 className="page-title">{t.title}</h1>
          <p className="page-subtitle mx-auto max-w-md">{t.subtitle}</p>
          {lists.length > 0 && (
            <TargetPicker
              lists={lists}
              value={target}
              onChange={setTarget}
              className="relative mx-auto mt-5 flex h-11 w-fit max-w-full items-center rounded-full border bg-card px-4 text-sm"
            />
          )}
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {ADD_WAYS.map(({ way, icon: Icon, label, hint }, i) => (
            <li key={way}>
              <button
                type="button"
                onClick={() => choose(way)}
                className={cn(
                  'flex h-full w-full items-center gap-4 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  i === 0 ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-card hover:bg-muted/60',
                )}
              >
                <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', i === 0 ? 'bg-primary-foreground/15' : 'bg-primary/10 text-primary')}>
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{label[locale]}</span>
                  <span className={cn('block text-sm', i === 0 ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{hint[locale]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {error && <Alert className="mt-4">{error}</Alert>}
        <p className="mt-8 text-center text-xs text-muted-foreground">{t.privacy}</p>
      </div>
    )
  }

  if (step === 'reading') {
    return (
      <div className="mx-auto max-w-md text-center">
        {shared}
        {preview && busy === 'photo' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="mx-auto mb-6 max-h-64 rounded-lg object-cover opacity-70 shadow-md" />
        )}
        <Loader2 className="mx-auto size-8 animate-spin text-primary" />
        <p className="mt-4 font-medium">{BUSY[busy ?? 'photo']}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {busy === 'link'
            ? t.readingLink
            : busy === 'titles'
              ? t.readingTitles
              : t.readingPhoto}
        </p>
      </div>
    )
  }

  const checked = items.filter((i) => i.checked).length
  const matching = items.filter((i) => i.pending).length

  return (
    <div className="mx-auto max-w-2xl">
      {shared}
      <button
        type="button"
        onClick={() => {
          if (items.length && !confirm(t.confirmReset)) return
          setItems([])
          setTitle('')
          setDescription('')
          setStep('pick')
        }}
        className="-ml-2 mb-2 inline-flex h-11 items-center gap-1 px-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> {t.startOver}
      </button>
      <h1 className="page-title">{items.length ? t.found(bookCount(items.length, locale)) : t.title}</h1>
      <p className="page-subtitle">
        {matching > 0 ? (
          <><Loader2 className="mr-1 inline size-4 animate-spin" /> {t.findingCovers}</>
        ) : items.length ? (
          t.reviewHint
        ) : (
          t.emptyHint
        )}
      </p>

      {items.length > 0 && (
        <Checklist
          items={items}
          onToggle={(key) =>
            setItems((prev) => prev.map((p) => (p.key === key ? { ...p, checked: !p.checked, touched: true } : p)))
          }
          onEdit={setEditing}
        />
      )}

      {!busy && items.some((i) => i.cutOff) && (
        <p className="mt-3 flex items-start gap-2 rounded-md bg-secondary px-3 py-3 text-sm">
          <Camera className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            {t.cutOff}
          </span>
        </p>
      )}

      {busy && (
        <p className="mt-3 flex items-center gap-2 rounded-md bg-muted px-3 py-3 text-sm">
          <Loader2 className="size-4 animate-spin text-primary" /> {BUSY[busy]}
        </p>
      )}

      <div className="mt-4 grid grid-cols-5 gap-2" role="group" aria-label={t.addMore}>
        {ADD_WAYS.map(({ way, icon: Icon, label }) => (
          <button
            key={way}
            type="button"
            onClick={() => choose(way)}
            aria-label={label[locale]}
            className="flex h-16 flex-col items-center justify-center gap-1 rounded-lg border bg-card text-xs font-medium hover:bg-muted/60"
          >
            <Icon className="size-5 text-primary" />
            {SHORT[way]}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-medium">{t.missing}</p>
        <BookSearch onPick={addManual} autoFocus={items.length === 0} />
        {unknownIsbns.length > 0 && (
          <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
            {t.notFound(unknownIsbns.join(', '))}
          </p>
        )}
      </div>

      <section className="mt-8 space-y-3">
        {lists.length > 0 && (
          <div>
            <p className="section-title">{t.whereThey}</p>
            <TargetPicker
              lists={lists}
              value={target}
              onChange={setTarget}
              className="input relative mt-2 flex items-center"
            />
          </div>
        )}
        {!target && (
          <div>
            <label htmlFor="list-title" className="section-title block">{t.listName}</label>
            <input id="list-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t.listNamePlaceholder} className="input mt-2" maxLength={120} />
            <label htmlFor="list-description" className="sr-only">{t.description}</label>
            <DescriptionInput id="list-description" value={description} onChange={setDescription} className="mt-2" />
          </div>
        )}
      </section>

      {error && <Alert className="mt-4">{error}</Alert>}

      <div className="sticky bottom-24 z-10 mt-8 md:bottom-4">
        <Button size="xl" className="w-full shadow-lg" disabled={!checked || step === 'saving'} onClick={save}>
          {step === 'saving' ? <Loader2 className="animate-spin" /> : <Check />}
          {step === 'saving'
            ? target ? t.adding : t.creating
            : target
              ? t.putOn(bookCount(checked, locale), lists.find((l) => l.slug === target)?.title)
              : t.create(bookCount(checked, locale))}
        </Button>
      </div>
    </div>
  )
}
