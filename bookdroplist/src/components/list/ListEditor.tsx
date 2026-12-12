'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Check, Crosshair, Loader2, MapPin, ScanBarcode, Trash2, X } from 'lucide-react'
import BarcodeScanner, { type ScanResult } from '../flow/BarcodeScanner'
import { Button, LinkButton } from '../ui/Button'
import BookCover from '../BookCover'
import BookSearch, { type WorkCandidate } from '../BookSearch'
import StatusPicker from '../StatusPicker'
import { STATUSES, STATUS_LABEL, type Status } from '@/lib/status'
import { shrinkImage } from '@/lib/shrinkImage'
import { cn } from '@/lib/cn'

export interface EditorEntry {
  id: string
  title: string
  author: string
  coverUrl: string | null
  ownStatus: Status | null
  price: number | null
}

export interface EditorList {
  slug: string
  title: string
  description: string | null
  defaultStatus: Status
  editMode: 'owner' | 'anyone_with_link'
  locationKind: 'private' | 'public'
  locationName: string | null
  hasLocation: boolean
  isOwner: boolean
  autoKind: 'have' | 'want' | null
}

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Er ging iets mis')
  return data
}

export default function ListEditor({ list, entries: initial }: { list: EditorList; entries: EditorEntry[] }) {
  const router = useRouter()
  const base = `/api/lists/${list.slug}`
  const [entries, setEntries] = useState(initial)
  const [title, setTitle] = useState(list.title)
  const [description, setDescription] = useState(list.description ?? '')
  const [defaultStatus, setDefaultStatus] = useState(list.defaultStatus)
  const [openEdit, setOpenEdit] = useState(list.editMode === 'anyone_with_link')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const [locKind, setLocKind] = useState(list.locationKind)
  const [locName, setLocName] = useState(list.locationName)
  const [hasLoc, setHasLoc] = useState(list.hasLocation)
  const [postcode, setPostcode] = useState('')
  const photoInput = useRef<HTMLInputElement>(null)
  const [barcode, setBarcode] = useState(false)
  const scanned = useRef<WorkCandidate[]>([])
  const unknown = useRef<string[]>([])

  // Barcodes are looked up while scanning and saved together on close
  const onCode = useCallback(async (isbn: string): Promise<ScanResult> => {
    try {
      const data = await fetch(`/api/isbn/${isbn}`).then((r) => r.json())
      if (data.work) {
        scanned.current.push({ ...data.work, isbn })
        return { isbn, title: data.work.title }
      }
    } catch {
      /* counted as unknown below */
    }
    unknown.current.push(isbn)
    return { isbn, title: null }
  }, [])

  function fail(err: unknown) {
    setError(err instanceof Error ? err.message : 'Er ging iets mis')
  }

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await send(base, 'PATCH', {
        title,
        description: description.trim() || null,
        defaultStatus,
        editMode: openEdit ? 'anyone_with_link' : 'owner',
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      router.refresh()
    } catch (err) {
      fail(err)
    } finally {
      setSaving(false)
    }
  }

  async function setLocation(lat: number, lng: number) {
    setBusy('loc')
    setError(null)
    try {
      const data = await send(base, 'PATCH', { location: { lat, lng, kind: locKind } })
      setHasLoc(true)
      setLocName(data.locationName ?? null)
      router.refresh()
      setNotice(locKind === 'private' ? 'Locatie opgeslagen, afgerond op ongeveer 500 meter.' : 'Locatie opgeslagen.')
    } catch (err) {
      fail(err)
    } finally {
      setBusy(null)
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) return setError('Je browser deelt geen locatie. Vul een postcode in.')
    setBusy('loc')
    navigator.geolocation.getCurrentPosition(
      (pos) => setLocation(pos.coords.latitude, pos.coords.longitude),
      () => {
        setBusy(null)
        setError('Locatie niet beschikbaar. Vul een postcode in.')
      },
      { enableHighAccuracy: locKind === 'public', timeout: 10000 },
    )
  }

  async function usePostcode(e: React.FormEvent) {
    e.preventDefault()
    if (!postcode.trim()) return
    setBusy('loc')
    setError(null)
    try {
      const hit = await send(`/api/geocode?q=${encodeURIComponent(postcode)}`, 'GET')
      await setLocation(hit.lat, hit.lng)
    } catch (err) {
      fail(err)
      setBusy(null)
    }
  }

  async function clearLocation() {
    setBusy('loc')
    try {
      await send(base, 'PATCH', { location: null })
      setHasLoc(false)
      setLocName(null)
      setNotice(null)
      router.refresh()
    } catch (err) {
      fail(err)
    } finally {
      setBusy(null)
    }
  }

  async function addBooks(books: WorkCandidate[]) {
    if (!books.length) return
    setBusy('add')
    setError(null)
    try {
      const data = await send(`${base}/entries`, 'POST', { books })
      setNotice(
        [data.added ? `${data.added} toegevoegd` : null, data.seenAgain ? `${data.seenAgain} stonden er al` : null]
          .filter(Boolean)
          .join(', ') || 'Niets nieuws gevonden',
      )
      const fresh = await send(`${base}/entries`, 'GET')
      setEntries(fresh.entries)
      router.refresh()
    } catch (err) {
      fail(err)
    } finally {
      setBusy(null)
    }
  }

  async function closeScanner() {
    setBarcode(false)
    const books = scanned.current
    const missing = unknown.current
    scanned.current = []
    unknown.current = []
    if (books.length) await addBooks(books)
    if (missing.length) setError(`Niet gevonden: ${missing.join(', ')}. Zoek ze op titel.`)
  }

  async function addPhoto(files: FileList | null) {
    if (!files?.length) return
    setBusy('photo')
    setError(null)
    try {
      const form = new FormData()
      for (const f of Array.from(files).slice(0, 4)) form.append('image', await shrinkImage(f), 'foto.jpg')
      const res = await fetch('/api/recognize', { method: 'POST', body: form })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      const sure = (data.books ?? []).filter((b: { confidence: number }) => b.confidence >= 0.6)
      await addBooks(sure)
    } catch (err) {
      fail(err)
      setBusy(null)
    }
  }

  async function updateEntry(id: string, patch: { status?: Status | null; price?: number | string | null }) {
    setError(null)
    try {
      await send(`/api/entries/${id}`, 'PATCH', patch)
      setEntries((prev) =>
        prev.map((e) =>
          e.id === id
            ? {
                ...e,
                ...(patch.status !== undefined ? { ownStatus: patch.status } : {}),
                ...(patch.price !== undefined ? { price: patch.price === '' || patch.price === null ? null : Number(String(patch.price).replace(',', '.')) } : {}),
              }
            : e,
        ),
      )
    } catch (err) {
      fail(err)
    }
  }

  async function removeEntry(id: string) {
    setError(null)
    try {
      await send(`/api/entries/${id}`, 'DELETE')
      setEntries((prev) => prev.filter((e) => e.id !== id))
    } catch (err) {
      fail(err)
    }
  }

  async function deleteList() {
    if (!confirm('Deze lijst definitief verwijderen?')) return
    try {
      await send(base, 'DELETE')
      router.push('/mijn')
      router.refresh()
    } catch (err) {
      fail(err)
    }
  }

  return (
    <div className="space-y-10">
      {error && (
        <p className="flex items-center justify-between rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="Sluiten"><X className="size-4" /></button>
        </p>
      )}
      {notice && (
        <p className="flex items-center justify-between rounded-md bg-secondary p-3 text-sm text-secondary-foreground">
          {notice}
          <button type="button" onClick={() => setNotice(null)} aria-label="Sluiten"><X className="size-4" /></button>
        </p>
      )}

      {/* Add books: everyone who may edit */}
      <section>
        <h2 className="section-title">Boeken toevoegen</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Zoek een titel, of maak een nieuwe foto: wat er al op staat telt als &ldquo;weer gezien&rdquo;.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1"><BookSearch onPick={(w) => addBooks([w])} /></div>
          <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={(e) => addPhoto(e.target.files)} />
          <Button variant="outline" onClick={() => photoInput.current?.click()} disabled={!!busy} className="sm:w-auto">
            {busy === 'photo' || busy === 'add' ? <Loader2 className="animate-spin" /> : <Camera />} Foto
          </Button>
          <Button variant="outline" onClick={() => setBarcode(true)} disabled={!!busy} className="sm:w-auto">
            <ScanBarcode /> Barcode
          </Button>
        </div>
        {barcode && <BarcodeScanner onCode={onCode} onClose={closeScanner} />}
      </section>

      {list.isOwner && (
        <>
          <form onSubmit={saveDetails} className="space-y-4">
            <h2 className="section-title">Lijst</h2>
            <div>
              <label htmlFor="title" className="mb-1 block text-sm font-medium">Naam</label>
              <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" maxLength={120} required />
            </div>
            <div>
              <label htmlFor="desc" className="mb-1 block text-sm font-medium">Beschrijving <span className="font-normal text-muted-foreground">(optioneel)</span></label>
              <textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} className="input h-auto py-2" rows={2} maxLength={1000} placeholder="Bijvoorbeeld: ophalen in het weekend" />
            </div>
            {!list.autoKind && (
              <div>
                <p className="mb-2 text-sm font-medium">Standaard voor alle boeken</p>
                <StatusPicker value={defaultStatus} onChange={setDefaultStatus} />
              </div>
            )}
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3">
              <input type="checkbox" checked={openEdit} onChange={(e) => setOpenEdit(e.target.checked)} className="mt-0.5 size-5 accent-primary" />
              <span className="text-sm">
                <span className="font-medium">Iedereen met de link mag aanvullen</span>
                <span className="block text-muted-foreground">Handig voor een minibieb of een gedeelde kast. Je kunt het altijd terugdraaien.</span>
              </span>
            </label>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Check />} {saved ? 'Opgeslagen' : 'Opslaan'}
            </Button>
          </form>

          <section>
            <h2 className="section-title">Waar staan de boeken?</h2>
            <div className="mt-2 inline-flex rounded-lg border bg-muted p-1 text-sm">
              {(['private', 'public'] as const).map((k) => (
                <button key={k} type="button" onClick={() => setLocKind(k)} className={cn('rounded-md px-3 py-1.5', locKind === k ? 'bg-card font-medium shadow-sm' : 'text-muted-foreground')}>
                  {k === 'private' ? 'Bij mij thuis' : 'Openbare plek'}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {locKind === 'private'
                ? 'We tonen alleen je buurt, afgerond op ongeveer 500 meter. Je adres blijft geheim.'
                : 'Een minibieb of boekenkast: de precieze plek is zichtbaar op de kaart.'}
            </p>
            {hasLoc && (
              <p className="mt-3 flex items-center gap-2 text-sm">
                <MapPin className="size-4 text-primary" />
                {locName ?? 'Locatie ingesteld'}
                <button type="button" onClick={clearLocation} className="text-muted-foreground underline hover:text-foreground">weghalen</button>
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" onClick={useMyLocation} disabled={busy === 'loc'}>
                {busy === 'loc' ? <Loader2 className="animate-spin" /> : <Crosshair />} Gebruik mijn locatie
              </Button>
              <form onSubmit={usePostcode} className="flex flex-1 gap-2">
                <input value={postcode} onChange={(e) => setPostcode(e.target.value)} placeholder="Of postcode, bv. 1012 AB" className="input flex-1" />
                <Button type="submit" variant="secondary" disabled={busy === 'loc'}>Zet</Button>
              </form>
            </div>
          </section>
        </>
      )}

      <section>
        <h2 className="section-title">{entries.length} boeken</h2>
        <ul className="mt-3 divide-y rounded-lg border bg-card">
          {entries.map((e) => {
            const status = e.ownStatus ?? defaultStatus
            return (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <BookCover title={e.title} author={e.author} coverUrl={e.coverUrl} flat className="w-9 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-medium">{e.title}</p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">{e.author}</p>
                </div>
                {list.isOwner && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Status van ${e.title}`}
                      value={e.ownStatus ?? ''}
                      onChange={(ev) => updateEntry(e.id, { status: (ev.target.value || null) as Status | null })}
                      className="input h-9 w-auto py-0 text-sm"
                    >
                      <option value="">{STATUS_LABEL[defaultStatus]} (standaard)</option>
                      {STATUSES.filter((s) => s !== defaultStatus).map((s) => (
                        <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                      ))}
                    </select>
                    {status === 'sell' && (
                      <input
                        aria-label={`Prijs van ${e.title}`}
                        defaultValue={e.price ?? ''}
                        inputMode="decimal"
                        placeholder="€"
                        onBlur={(ev) => ev.target.value !== String(e.price ?? '') && updateEntry(e.id, { price: ev.target.value })}
                        className="input h-9 w-20 py-0 text-sm"
                      />
                    )}
                  </div>
                )}
                {list.isOwner && (
                  <button type="button" aria-label={`Verwijder ${e.title}`} onClick={() => removeEntry(e.id)} className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-between">
        {list.isOwner ? (
          <Button variant="ghost" onClick={deleteList} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 /> Lijst verwijderen
          </Button>
        ) : <span />}
        <LinkButton href={`/l/${list.slug}`}>Klaar</LinkButton>
      </div>
    </div>
  )
}
