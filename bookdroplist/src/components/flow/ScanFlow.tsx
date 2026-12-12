'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, ImagePlus, Loader2, Check, X, PenLine, ArrowLeft, ScanBarcode } from 'lucide-react'
import BarcodeScanner, { type ScanResult } from './BarcodeScanner'
import { Button } from '../ui/Button'
import BookCover from '../BookCover'
import BookSearch, { type WorkCandidate } from '../BookSearch'
import StatusPicker from '../StatusPicker'
import { cn } from '@/lib/cn'
import type { Status } from '@/lib/status'
import { shrinkImage as shrink } from '@/lib/shrinkImage'

interface Item extends WorkCandidate {
  key: string
  readTitle?: string
  confidence: number
  checked: boolean
}

type Step = 'pick' | 'scanning' | 'review' | 'saving'

const LOW = 0.6
export default function ScanFlow() {
  const router = useRouter()
  const cameraInput = useRef<HTMLInputElement>(null)
  const libraryInput = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<Step>('pick')
  const [items, setItems] = useState<Item[]>([])
  const [status, setStatus] = useState<Status>('have')
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [barcode, setBarcode] = useState(false)
  const [unknownIsbns, setUnknownIsbns] = useState<string[]>([])

  // A scanned ISBN: look it up and put it ticked on the checklist
  const onCode = useCallback(async (isbn: string): Promise<ScanResult> => {
    try {
      const res = await fetch(`/api/isbn/${isbn}`)
      const data = await res.json()
      const w: WorkCandidate | null = data.work
      if (!w) {
        setUnknownIsbns((u) => (u.includes(isbn) ? u : [...u, isbn]))
        return { isbn, title: null }
      }
      const key = w.workId ?? `isbn:${isbn}`
      setItems((prev) => (prev.some((p) => p.key === key) ? prev : [...prev, { ...w, isbn, key, confidence: 1, checked: true }]))
      return { isbn, title: w.title }
    } catch {
      setUnknownIsbns((u) => (u.includes(isbn) ? u : [...u, isbn]))
      return { isbn, title: null }
    }
  }, [])

  const scanner = barcode && (
    <BarcodeScanner
      onCode={onCode}
      onClose={() => {
        setBarcode(false)
        setStep('review')
      }}
    />
  )

  async function scan(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    setStep('scanning')
    const list = Array.from(files).slice(0, 4)
    setPreview(URL.createObjectURL(list[0]))
    try {
      const form = new FormData()
      for (const f of list) form.append('image', await shrink(f), 'foto.jpg')
      const res = await fetch('/api/recognize', { method: 'POST', body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Het lezen van de foto lukte niet')
      const books: (WorkCandidate & { key: string; readTitle: string; confidence: number })[] = data.books ?? []
      setItems((prev) => [
        ...prev,
        ...books
          .filter((b) => !prev.some((p) => p.key === b.key))
          .map((b) => ({ ...b, checked: b.confidence >= LOW })),
      ])
      setStep('review')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Er ging iets mis')
      setStep(items.length ? 'review' : 'pick')
    }
  }

  function addManual(w: WorkCandidate) {
    const key = w.workId ?? `m:${w.title.toLowerCase()}`
    setItems((prev) => (prev.some((p) => p.key === key) ? prev : [...prev, { ...w, key, confidence: 1, checked: true }]))
    setStep('review')
  }

  async function save() {
    const books = items.filter((i) => i.checked)
    if (!books.length) return
    setStep('saving')
    setError(null)
    try {
      const res = await fetch('/api/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || undefined,
          defaultStatus: status,
          books: books.map(({ workId, title, author, coverUrl, year, isbn }) => ({ workId, title, author, coverUrl, year, isbn })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'De lijst kon niet worden gemaakt')
      router.push(`/l/${data.slug}?nieuw=1`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Er ging iets mis')
      setStep('review')
    }
  }

  const fileInputs = (
    <>
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => scan(e.target.files)} />
      <input ref={libraryInput} type="file" accept="image/*" multiple hidden onChange={(e) => scan(e.target.files)} />
    </>
  )

  if (step === 'pick') {
    return (
      <div className="mx-auto max-w-xl text-center">
        {fileInputs}
        {scanner}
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
          <Button size="lg" variant="outline" onClick={() => setBarcode(true)} className="w-full">
            <ScanBarcode /> Scan barcodes
          </Button>
          <button type="button" onClick={() => setStep('review')} className="mt-1 text-sm text-muted-foreground hover:text-foreground">
            <PenLine className="mr-1 inline size-3.5" /> Of typ titels zelf in
          </button>
        </div>
        {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
        <p className="mt-10 text-xs text-muted-foreground">Je foto wordt alleen gelezen, nooit bewaard.</p>
      </div>
    )
  }

  if (step === 'scanning') {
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
      {fileInputs}
      {scanner}
      <button type="button" onClick={() => { setItems([]); setStep('pick') }} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Opnieuw
      </button>
      <h1 className="page-title">{items.length ? `${items.length} boeken gevonden` : 'Boeken toevoegen'}</h1>
      <p className="page-subtitle">Vink uit wat niet klopt. Grijze boeken lazen we niet zeker.</p>

      {items.length > 0 && (
        <ul className="mt-6 divide-y rounded-lg border bg-card">
          {items.map((item) => {
            const unsure = item.confidence < LOW
            return (
              <li key={item.key}>
                <label className={cn('flex cursor-pointer items-center gap-3 px-3 py-2.5', !item.checked && 'opacity-50')}>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => setItems((prev) => prev.map((p) => (p.key === item.key ? { ...p, checked: !p.checked } : p)))}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <BookCover title={item.title} author={item.author} coverUrl={item.coverUrl} flat className="w-10 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 font-medium">{item.title}</span>
                    <span className="line-clamp-1 text-sm text-muted-foreground">
                      {item.author || 'Schrijver onbekend'}
                      {unsure && <span className="ml-2 text-xs text-warning">niet zeker</span>}
                    </span>
                    {item.readTitle && item.readTitle.toLowerCase() !== item.title.toLowerCase() && (
                      <span className="line-clamp-1 text-xs text-muted-foreground">Gelezen: {item.readTitle}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    aria-label={`Verwijder ${item.title}`}
                    onClick={(e) => { e.preventDefault(); setItems((prev) => prev.filter((p) => p.key !== item.key)) }}
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </label>
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium">Mist er een boek?</p>
        <BookSearch onPick={addManual} autoFocus={items.length === 0} />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <button type="button" onClick={() => libraryInput.current?.click()} className="text-sm text-primary hover:underline">
            <ImagePlus className="mr-1 inline size-3.5" /> Nog een foto toevoegen
          </button>
          <button type="button" onClick={() => setBarcode(true)} className="text-sm text-primary hover:underline">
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

      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

      <div className="sticky bottom-24 z-10 mt-8 md:bottom-4">
        <Button size="xl" className="w-full shadow-lg" disabled={!checked || step === 'saving'} onClick={save}>
          {step === 'saving' ? <Loader2 className="animate-spin" /> : <Check />}
          {step === 'saving' ? 'Lijst maken…' : `Maak lijst met ${checked} ${checked === 1 ? 'boek' : 'boeken'}`}
        </Button>
      </div>
    </div>
  )
}
