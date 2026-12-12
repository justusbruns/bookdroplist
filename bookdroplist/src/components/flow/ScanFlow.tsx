'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Camera, Check, ImagePlus, Loader2, PenLine, ScanBarcode } from 'lucide-react'
import BarcodeScanner, { type ScanResult } from './BarcodeScanner'
import Checklist, { type ChecklistItem } from './Checklist'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import BookSearch from '../BookSearch'
import StatusPicker from '../StatusPicker'
import { api, CONFIDENT, errorText, findIsbn, recognizePhotos } from '@/lib/client'
import { bookCount } from '@/lib/text'
import type { Status } from '@/lib/status'
import type { WorkCandidate } from '@/lib/types'

type Step = 'pick' | 'reading' | 'review' | 'saving'

/** Add items that are not on the checklist yet */
function merge(prev: ChecklistItem[], add: ChecklistItem[]): ChecklistItem[] {
  const keys = new Set(prev.map((p) => p.key))
  return [...prev, ...add.filter((a) => !keys.has(a.key))]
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

  async function read(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    setStep('reading')
    setPreview(URL.createObjectURL(files[0]))
    try {
      const books = await recognizePhotos(files)
      setItems((prev) => merge(prev, books.map((b) => ({ ...b, checked: b.confidence >= CONFIDENT }))))
      setStep('review')
    } catch (err) {
      setError(errorText(err))
      setStep(items.length ? 'review' : 'pick')
    }
  }

  function addManual(w: WorkCandidate) {
    setItems((prev) => merge(prev, [{ ...w, key: w.workId ?? `m:${w.title.toLowerCase()}`, confidence: 1, checked: true }]))
    setStep('review')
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
        <p className="mt-1 text-sm text-muted-foreground">Dit duurt meestal 10 tot 20 seconden.</p>
      </div>
    )
  }

  const checked = items.filter((i) => i.checked).length

  return (
    <div className="mx-auto max-w-2xl">
      {shared}
      <button
        type="button"
        onClick={() => {
          setItems([])
          setStep('pick')
        }}
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Opnieuw
      </button>
      <h1 className="page-title">{items.length ? `${bookCount(items.length)} gevonden` : 'Boeken toevoegen'}</h1>
      <p className="page-subtitle">Vink uit wat niet klopt. Grijze boeken lazen we niet zeker.</p>

      {items.length > 0 && (
        <Checklist
          items={items}
          onToggle={(key) => setItems((prev) => prev.map((p) => (p.key === key ? { ...p, checked: !p.checked } : p)))}
          onRemove={(key) => setItems((prev) => prev.filter((p) => p.key !== key))}
        />
      )}

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium">Mist er een boek?</p>
        <BookSearch onPick={addManual} autoFocus={items.length === 0} />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <button type="button" onClick={() => libraryInput.current?.click()} className="text-sm text-primary hover:underline">
            <ImagePlus className="mr-1 inline size-3.5" /> Nog een foto toevoegen
          </button>
          <button type="button" onClick={() => setScanning(true)} className="text-sm text-primary hover:underline">
            <ScanBarcode className="mr-1 inline size-3.5" /> Barcodes scannen
          </button>
        </div>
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
