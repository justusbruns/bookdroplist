'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Camera, Check, ImagePlus, Loader2, PenLine, ScanBarcode } from 'lucide-react'
import BarcodeScanner, { type ScanResult } from './BarcodeScanner'
import Checklist, { type ChecklistItem } from './Checklist'
import ReplaceBook from './ReplaceBook'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import BookSearch from '../BookSearch'
import StatusPicker from '../StatusPicker'
import { api, CONFIDENT, errorText, findIsbn, recognizePhotos } from '@/lib/client'
import { onPendingPhotos, takePendingPhotos } from '@/lib/pendingPhotos'
import { bookCount } from '@/lib/text'
import type { Status } from '@/lib/status'
import type { RecognizedBook, WorkCandidate } from '@/lib/types'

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

/**
 * New list: photo (or barcodes, or typing) → checklist → status and name → list.
 */
export default function ScanFlow() {
  const router = useRouter()
  const cameraInput = useRef<HTMLInputElement>(null)
  const libraryInput = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('pick')
  const [items, setItems] = useState<ChecklistItem[]>([])
  const [status, setStatus] = useState<Status>('have')
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [unknownIsbns, setUnknownIsbns] = useState<string[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  // Reading a further photo while the checklist is on screen
  const [readingMore, setReadingMore] = useState(false)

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

  // The checklist appears as soon as the spines are read; matches fill it in
  const read = useCallback(async (files: FileList | File[] | null) => {
    if (!files?.length) return
    setError(null)
    setStep((s) => (s === 'review' ? s : 'reading'))
    setPreview(URL.createObjectURL(files[0]))
    setReadingMore(true)
    try {
      await recognizePhotos(files, (event) => {
        if (event.type === 'read') {
          setItems((prev) =>
            merge(prev, event.books.map((b) => ({ ...b, pending: true, checked: b.confidence >= CONFIDENT }))),
          )
          setStep('review')
          setReadingMore(false)
        } else {
          setItems((prev) => applyMatch(prev, event.book))
        }
      })
      setStep('review')
    } catch (err) {
      setError(errorText(err))
      setStep((s) => (s === 'reading' ? 'pick' : s))
    } finally {
      setReadingMore(false)
    }
  }, [])

  // A photo taken with the camera button in the menu
  useEffect(() => {
    const pickUp = () => {
      const files = takePendingPhotos()
      if (files) read(files)
    }
    pickUp()
    return onPendingPhotos(pickUp)
  }, [read])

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
    try {
      const { slug } = await api<{ slug: string }>('/api/lists', {
        method: 'POST',
        body: {
          title: title.trim() || undefined,
          defaultStatus: status,
          books: books.map(({ workId, title, author, coverUrl, year, isbn }) => ({ workId, title, author, coverUrl, year, isbn })),
        },
      })
      router.push(`/l/${slug}?nieuw=1`)
    } catch (err) {
      setError(errorText(err, 'De lijst kon niet worden gemaakt'))
      setStep('review')
    }
  }

  // Inputs and scanner stay mounted across steps
  const shared = (
    <>
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => read(e.target.files)} />
      <input ref={libraryInput} type="file" accept="image/*" multiple hidden onChange={(e) => read(e.target.files)} />
      {scanning && (
        <BarcodeScanner
          onCode={onCode}
          onClose={() => {
            setScanning(false)
            setStep('review')
          }}
        />
      )}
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
      <div className="mx-auto max-w-xl text-center">
        {shared}
        <h1 className="page-title">Fotografeer je boekenplank</h1>
        <p className="page-subtitle mx-auto max-w-md">
          Wij lezen de ruggen, jij vinkt aan wat klopt. Binnen een minuut heb je een lijst om te delen.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <Button size="xl" onClick={() => cameraInput.current?.click()} className="w-full">
            <Camera /> Foto maken
          </Button>
          <Button size="lg" variant="outline" onClick={() => libraryInput.current?.click()} className="w-full">
            <ImagePlus /> Kies uit je foto&apos;s
          </Button>
          <Button size="lg" variant="outline" onClick={() => setScanning(true)} className="w-full">
            <ScanBarcode /> Scan barcodes
          </Button>
          <button type="button" onClick={() => setStep('review')} className="mt-1 text-sm text-muted-foreground hover:text-foreground">
            <PenLine className="mr-1 inline size-3.5" /> Of typ titels zelf in
          </button>
        </div>
        {error && <Alert className="mt-4">{error}</Alert>}
        <p className="mt-10 text-xs text-muted-foreground">Je foto wordt alleen gelezen, nooit bewaard.</p>
      </div>
    )
  }

  if (step === 'reading') {
    return (
      <div className="mx-auto max-w-md text-center">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="mx-auto mb-6 max-h-64 rounded-lg object-cover opacity-70 shadow-md" />
        )}
        <Loader2 className="mx-auto size-8 animate-spin text-primary" />
        <p className="mt-4 font-medium">Ruggen lezen…</p>
        <p className="mt-1 text-sm text-muted-foreground">Meestal binnen 10 seconden. Je kunt het lijstje alvast nakijken terwijl we de omslagen zoeken.</p>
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
          if (items.length && !confirm('Alles wissen en opnieuw beginnen?')) return
          setItems([])
          setStep('pick')
        }}
        className="-ml-2 mb-2 inline-flex h-11 items-center gap-1 px-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Begin opnieuw
      </button>
      <h1 className="page-title">{items.length ? `${bookCount(items.length)} gevonden` : 'Boeken toevoegen'}</h1>
      <p className="page-subtitle">
        {matching > 0 ? (
          <><Loader2 className="mr-1 inline size-4 animate-spin" /> Omslagen zoeken… Vink alvast uit wat niet klopt.</>
        ) : items.length ? (
          'Vink uit wat niet klopt. Verkeerd boek? Tik op het potlood.'
        ) : (
          'Zoek op titel, schrijver of ISBN, of scan de barcodes.'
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

      {readingMore && (
        <p className="mt-3 flex items-center gap-2 rounded-md bg-muted px-3 py-3 text-sm">
          <Loader2 className="size-4 animate-spin text-primary" /> Nieuwe foto lezen…
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" size="lg" onClick={() => cameraInput.current?.click()} disabled={readingMore}>
          <Camera /> Nog een foto
        </Button>
        <Button variant="outline" size="lg" onClick={() => setScanning(true)}>
          <ScanBarcode /> Barcodes
        </Button>
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-medium">Mist er een boek?</p>
        <BookSearch onPick={addManual} autoFocus={items.length === 0} />
        {unknownIsbns.length > 0 && (
          <p className="mt-3 rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
            Niet gevonden: {unknownIsbns.join(', ')}. Typ de titel hierboven om ze toe te voegen.
          </p>
        )}
      </div>

      <section className="mt-8">
        <h2 className="section-title">Wat wil je met deze boeken?</h2>
        <p className="mb-3 text-sm text-muted-foreground">Dit geldt voor de hele lijst. Per boek kun je het later nog aanpassen.</p>
        <StatusPicker value={status} onChange={setStatus} />
      </section>

      <section className="mt-6">
        <label htmlFor="list-title" className="section-title block">Naam van de lijst</label>
        <input id="list-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mijn boeken" className="input mt-2" maxLength={120} />
      </section>

      {error && <Alert className="mt-4">{error}</Alert>}

      <div className="sticky bottom-24 z-10 mt-8 md:bottom-4">
        <Button size="xl" className="w-full shadow-lg" disabled={!checked || step === 'saving'} onClick={save}>
          {step === 'saving' ? <Loader2 className="animate-spin" /> : <Check />}
          {step === 'saving' ? 'Lijst maken…' : `Maak lijst met ${bookCount(checked)}`}
        </Button>
      </div>
    </div>
  )
}
