'use client'

import { useCallback, useState } from 'react'
import { ScanBarcode, Trash2 } from 'lucide-react'
import Sheet from '../ui/Sheet'
import BookSearch from '../BookSearch'
import { Button } from '../ui/Button'
import CameraScanner, { type ScanResult } from './CameraScanner'
import { findIsbn } from '@/lib/client'
import type { ChecklistItem } from './Checklist'
import type { WorkCandidate } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    label: 'Ander boek kiezen',
    which: 'Welk boek is het?',
    weRead: 'Op de foto lazen we: ',
    scan: 'Scan barcode',
    remove: 'Weghalen',
  },
  {
    label: 'Choose a different book',
    which: 'Which book is it?',
    weRead: 'In the photo we read: ',
    scan: 'Scan barcode',
    remove: 'Remove',
  },
)

/**
 * The precise way: a book read wrongly, or matched to the wrong edition. Search
 * again from what was read, or scan the barcode on the back of the book.
 */
export default function ReplaceBook({
  item,
  onReplace,
  onRemove,
  onClose,
}: {
  item: ChecklistItem
  onReplace: (w: WorkCandidate) => void
  onRemove: () => void
  onClose: () => void
}) {
  const t = useT(m)
  const [scanning, setScanning] = useState(false)
  const read = [item.readTitle, item.readAuthor].filter(Boolean).join(' ')

  const onCode = useCallback(
    async (isbn: string): Promise<ScanResult> => {
      const work = await findIsbn(isbn)
      if (work) {
        onReplace(work)
        setScanning(false)
      }
      return { isbn, title: work?.title ?? null }
    },
    [onReplace],
  )

  if (scanning) return <CameraScanner onCode={onCode} onClose={() => setScanning(false)} />

  return (
    <Sheet label={t.label} onClose={onClose}>
      <h2 className="pr-8 font-serif text-xl font-semibold">{t.which}</h2>
      {item.readTitle && (
        <p className="mt-1 text-sm text-muted-foreground">
          {t.weRead}<span className="text-foreground">{item.readTitle}</span>
          {item.readAuthor && <> · {item.readAuthor}</>}
        </p>
      )}
      <div className="mt-4">
        <BookSearch onPick={onReplace} initialQuery={read || item.title} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="outline" size="lg" onClick={() => setScanning(true)}>
          <ScanBarcode /> {t.scan}
        </Button>
        <Button variant="ghost" size="lg" onClick={onRemove} className="text-destructive hover:text-destructive">
          <Trash2 /> {t.remove}
        </Button>
      </div>
    </Sheet>
  )
}
