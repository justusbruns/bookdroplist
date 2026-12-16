'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2, Plus, ScanBarcode } from 'lucide-react'
import CameraScanner, { type ScanResult } from '../flow/CameraScanner'
import BookSearch from '../BookSearch'
import { Button } from '../ui/Button'
import Alert from '../ui/Alert'
import Sheet from '../ui/Sheet'
import { api, errorText, findIsbn } from '@/lib/client'
import type { WorkCandidate } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    addBook: 'Boek toevoegen',
    alreadyThere: (title: string) => `${title} (stond er al)`,
    addFailed: 'Toevoegen lukte niet',
    hint: 'Zoek op titel, schrijver of ISBN, of scan de barcode.',
    scan: 'Barcodes scannen',
    done: 'Klaar',
  },
  {
    addBook: 'Add book',
    alreadyThere: (title: string) => `${title} (already on it)`,
    addFailed: 'Couldn’t add it',
    hint: 'Search by title, author or ISBN, or scan the barcode.',
    scan: 'Scan barcodes',
    done: 'Done',
  },
)

/** The empty book with a plus at the end of a list, and the sheet it opens */
export default function QuickAdd({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false)
  const t = useT(m)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="group block w-full text-left" aria-label={t.addBook}>
        {/* On the same shelf as the covers: standing on the bottom of a 3:5 slot */}
        <div className="book-perspective flex aspect-[3/5] items-end">
          <div className="add-book-card w-full">
            <Plus className="size-16" strokeWidth={1.5} />
          </div>
        </div>
        <p className="mt-3 text-sm font-medium text-muted-foreground group-hover:text-primary">{t.addBook}</p>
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
  const t = useT(m)

  const add = useCallback(
    async (book: WorkCandidate) => {
      setBusy(true)
      setError(null)
      try {
        const { added: n } = await api<{ added: number }>(`/api/lists/${slug}/entries`, { method: 'POST', body: { books: [book] } })
        setAdded((a) => [n ? book.title : t.alreadyThere(book.title), ...a])
      } catch (err) {
        setError(errorText(err, t.addFailed))
      } finally {
        setBusy(false)
      }
    },
    [slug, t],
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
    <Sheet label={t.addBook} onClose={close}>
      <h2 className="pr-8 font-serif text-xl font-semibold">{t.addBook}</h2>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">{t.hint}</p>
      <BookSearch onPick={add} autoFocus />
      <Button variant="outline" className="mt-3 w-full" onClick={() => setScanning(true)} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <ScanBarcode />} {t.scan}
      </Button>
      {error && <Alert className="mt-3">{error}</Alert>}
      {added.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {added.map((title, i) => (
            <li key={i} className="flex items-center gap-2">
              <Check className="size-4 shrink-0 text-success" /> <span className="line-clamp-1">{title}</span>
            </li>
          ))}
        </ul>
      )}
      <Button className="mt-5 w-full" onClick={close}>{t.done}</Button>
      {scanning && <CameraScanner onCode={onCode} onClose={() => setScanning(false)} />}
    </Sheet>
  )
}
