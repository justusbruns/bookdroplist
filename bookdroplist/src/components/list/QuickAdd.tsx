'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Plus, ScanBarcode } from 'lucide-react'
import BarcodeScanner, { type ScanResult } from '../flow/BarcodeScanner'
import BookSearch from '../BookSearch'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import Sheet from '../ui/Sheet'
import { api, errorText, findIsbn } from '@/lib/client'
import type { WorkCandidate } from '@/lib/types'

/** The empty book with a plus at the end of a list, and the sheet it opens */
export default function QuickAdd({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="group block w-full text-left" aria-label="Boek toevoegen">
        <div className="book-perspective">
          <div className="add-book-card">
            <Plus className="size-16" strokeWidth={1.5} />
          </div>
        </div>
        <p className="mt-3 text-sm font-medium text-muted-foreground group-hover:text-primary">Boek toevoegen</p>
      </button>
      {open && <QuickAddSheet slug={slug} onClose={() => setOpen(false)} />}
    </>
  )
}

function QuickAddSheet({ slug, onClose }: { slug: string; onClose: () => void }) {
  const router = useRouter()
  const [added, setAdded] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const add = useCallback(
    async (book: WorkCandidate) => {
      setBusy(true)
      setError(null)
      try {
        const { added: n } = await api<{ added: number }>(`/api/lists/${slug}/entries`, { method: 'POST', body: { books: [book] } })
        setAdded((a) => [n ? book.title : `${book.title} (stond er al)`, ...a])
      } catch (err) {
        setError(errorText(err, 'Toevoegen lukte niet'))
      } finally {
        setBusy(false)
      }
    },
    [slug],
  )

  const onCode = useCallback(
    async (isbn: string): Promise<ScanResult> => {
      const work = await findIsbn(isbn)
      if (work) await add(work)
      return { isbn, title: work?.title ?? null }
    },
    [add],
  )

  function close() {
    if (added.length) router.refresh()
    onClose()
  }

  return (
    <Sheet label="Boek toevoegen" onClose={close}>
      <h2 className="pr-8 font-serif text-xl font-semibold">Boek toevoegen</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">Zoek op titel, schrijver of ISBN, of scan de barcode.</p>
      <BookSearch onPick={add} autoFocus />
      <Button variant="outline" className="mt-3 w-full" onClick={() => setScanning(true)} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <ScanBarcode />} Barcodes scannen
      </Button>
      {error && <Alert className="mt-3">{error}</Alert>}
      {added.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {added.map((t, i) => (
            <li key={i} className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-success" /> <span className="line-clamp-1">{t}</span>
            </li>
          ))}
        </ul>
      )}
      <Button className="mt-5 w-full" onClick={close}>Klaar</Button>
      {scanning && <BarcodeScanner onCode={onCode} onClose={() => setScanning(false)} />}
    </Sheet>
  )
}
