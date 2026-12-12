'use client'

import { useCallback, useRef, useState } from 'react'
import { Camera, Loader2, ScanBarcode } from 'lucide-react'
import BarcodeScanner, { type ScanResult } from '../../flow/BarcodeScanner'
import BookSearch from '../../BookSearch'
import { Button } from '../../ui/Button'
import { api, CONFIDENT, errorText, findIsbn, recognizePhotos } from '@/lib/client'
import type { EditorEntry, WorkCandidate } from '@/lib/types'

/**
 * Search, photo or barcodes. Everyone who may edit the list can add; books
 * already on it count as "seen again".
 */
export default function AddBooks({
  slug,
  onAdded,
  onError,
}: {
  slug: string
  onAdded: (entries: EditorEntry[], notice: string) => void
  onError: (message: string | null) => void
}) {
  const url = `/api/lists/${slug}/entries`
  const photoInput = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [scanning, setScanning] = useState(false)
  // Barcodes are looked up while scanning and saved together on close
  const scanned = useRef<WorkCandidate[]>([])
  const unknown = useRef<string[]>([])

  const onCode = useCallback(async (isbn: string): Promise<ScanResult> => {
    const work = await findIsbn(isbn)
    if (work) scanned.current.push(work)
    else unknown.current.push(isbn)
    return { isbn, title: work?.title ?? null }
  }, [])

  async function add(books: WorkCandidate[] | (() => Promise<WorkCandidate[]>)) {
    setBusy(true)
    onError(null)
    try {
      const list = typeof books === 'function' ? await books() : books
      if (!list.length) return
      const { added, seenAgain } = await api<{ added: number; seenAgain: number }>(url, { method: 'POST', body: { books: list } })
      const { entries } = await api<{ entries: EditorEntry[] }>(url)
      const notice = [added ? `${added} toegevoegd` : null, seenAgain ? `${seenAgain} stonden er al` : null]
        .filter(Boolean)
        .join(', ')
      onAdded(entries, notice || 'Niets nieuws gevonden')
    } catch (err) {
      onError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  async function closeScanner() {
    setScanning(false)
    const books = scanned.current
    const missing = unknown.current
    scanned.current = []
    unknown.current = []
    await add(books)
    if (missing.length) onError(`Niet gevonden: ${missing.join(', ')}. Zoek ze op titel.`)
  }

  return (
    <section>
      <h2 className="section-title">Boeken toevoegen</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Zoek een titel, of maak een nieuwe foto: wat er al op staat telt als &ldquo;weer gezien&rdquo;.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <BookSearch onPick={(w) => add([w])} />
        </div>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = e.target.files
            if (files?.length) add(async () => (await recognizePhotos(files)).filter((b) => b.confidence >= CONFIDENT))
          }}
        />
        <Button variant="outline" onClick={() => photoInput.current?.click()} disabled={busy} className="sm:w-auto">
          {busy ? <Loader2 className="animate-spin" /> : <Camera />} Foto
        </Button>
        <Button variant="outline" onClick={() => setScanning(true)} disabled={busy} className="sm:w-auto">
          <ScanBarcode /> Barcode
        </Button>
      </div>
      {scanning && <BarcodeScanner onCode={onCode} onClose={closeScanner} />}
    </section>
  )
}
