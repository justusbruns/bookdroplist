'use client'

import { useState } from 'react'
import { Check, ClipboardList, Copy, Download, Mail, MessageCircle, Printer, QrCode, Share2, Sheet as SheetIcon } from 'lucide-react'
import { Button } from '../ui/Button'
import Sheet from '../ui/Sheet'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'
import { cn } from '@/lib/cn'

const m = messages(
  {
    share: 'Delen',
    heading: 'Deel deze lijst',
    copy: 'Kopieer',
    copied: 'Gekopieerd',
    shareVia: 'Delen via…',
    whatsapp: 'WhatsApp',
    email: 'E-mail',
    copyText: 'Kopieer als tekst',
    textCopied: 'Lijst gekopieerd',
    print: 'Printen',
    qr: 'QR-code',
    qrHint: 'Scan om de lijst te openen. Handig op een briefje bij de minibieb of in een boek.',
    downloadQr: 'Download QR-code',
    csv: 'Download als spreadsheet (CSV)',
    open: 'Iedereen met deze link kan de lijst bekijken.',
    shorter: 'Een kortere link met je naam erin? Zet de lijst op je eigen pagina via Bewerken.',
    books: (n: number) => (n === 1 ? '1 boek' : `${n} boeken`),
    csvHead: 'Titel|Schrijver|Jaar',
    // Dutch Excel reads ; as the column separator
    csvSep: ';',
  },
  {
    share: 'Share',
    heading: 'Share this list',
    copy: 'Copy',
    copied: 'Copied',
    shareVia: 'Share via…',
    whatsapp: 'WhatsApp',
    email: 'Email',
    copyText: 'Copy as text',
    textCopied: 'List copied',
    print: 'Print',
    qr: 'QR code',
    qrHint: 'Scan to open the list. Handy on a note at the little free library or inside a book.',
    downloadQr: 'Download QR code',
    csv: 'Download as spreadsheet (CSV)',
    open: 'Anyone with this link can view the list.',
    shorter: 'A shorter link with your name in it? Put the list on your own page under Edit.',
    books: (n: number) => (n === 1 ? '1 book' : `${n} books`),
    csvHead: 'Title|Author|Year',
    csvSep: ',',
  },
)

export interface ShareBook {
  title: string
  author: string
  year: number | null
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const fileName = (title: string, ext: string) =>
  `${title.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'lijst'}.${ext}`

function download(name: string, blob: Blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/**
 * The share button of a list and its panel: the link to copy, the phone's own
 * share menu, WhatsApp, email, the list as text, print, a QR code and a CSV.
 */
export default function ShareList({
  url,
  title,
  description,
  books,
  qrSvg,
  hintShorter = false,
  size = 'default',
  variant = 'outline',
}: {
  url: string
  title: string
  description: string | null
  books: ShareBook[]
  qrSvg: string
  /** The owner of a list that is not public: tell how to get a readable link */
  hintShorter?: boolean
  size?: 'sm' | 'default'
  variant?: 'default' | 'outline'
}) {
  const t = useT(m)
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<'link' | 'text' | null>(null)
  const [showQr, setShowQr] = useState(false)

  const shown = url.replace(/^https?:\/\//, '')
  const line = (b: ShareBook, i: number) => `${i + 1}. ${b.title}${b.author ? ` — ${b.author}` : ''}`
  const plain = [title, description, t.books(books.length), '', ...books.map(line), '', url]
    .filter((l) => l !== null)
    .join('\n')
  const html =
    `<p><strong>${esc(title)}</strong>${description ? `<br>${esc(description)}` : ''}</p><ol>` +
    books.map((b) => `<li><em>${esc(b.title)}</em>${b.author ? ` — ${esc(b.author)}` : ''}</li>`).join('') +
    `</ol><p><a href="${esc(url)}">${esc(shown)}</a></p>`

  function flash(what: 'link' | 'text') {
    setDone(what)
    setTimeout(() => setDone(null), 2000)
  }

  async function copyLink() {
    await navigator.clipboard.writeText(url)
    flash('link')
  }

  async function copyText() {
    // As formatted text where it can be pasted (mail, documents), else plain
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([plain], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ])
    } catch {
      await navigator.clipboard.writeText(plain)
    }
    flash('text')
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, text: `${title}\n`, url })
    } catch {
      /* cancelled */
    }
  }

  function print() {
    setOpen(false)
    // After the panel has gone
    setTimeout(() => window.print(), 50)
  }

  function downloadCsv() {
    const cell = (v: string | number | null) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const rows = [t.csvHead.split('|'), ...books.map((b) => [b.title, b.author, b.year])].map((r) => r.map(cell).join(t.csvSep))
    download(fileName(title, 'csv'), new Blob(['﻿' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  }

  async function downloadQr() {
    // A PNG, large enough to print sharp
    const img = new Image()
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 1024, 1024)
    ctx.drawImage(img, 64, 64, 896, 896)
    canvas.toBlob((blob) => blob && download(fileName(title, 'png'), blob), 'image/png')
  }

  const canNativeShare = typeof navigator !== 'undefined' && 'share' in navigator
  const tile =
    'flex flex-col items-center justify-center gap-1.5 rounded-xl border border-border p-3 text-center text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5 [&_svg]:text-primary'

  return (
    <>
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        <Share2 /> {t.share}
      </Button>
      {open && (
        <Sheet label={t.heading} onClose={() => setOpen(false)}>
          <h2 className="pr-8 text-lg font-semibold">{t.heading}</h2>

          <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-muted/40 p-1.5 pl-3">
            <span className="min-w-0 flex-1 truncate font-mono text-sm" title={url}>
              {shown}
            </span>
            <Button size="sm" onClick={copyLink} className="shrink-0">
              {done === 'link' ? <Check /> : <Copy />}
              {done === 'link' ? t.copied : t.copy}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{hintShorter ? t.shorter : t.open}</p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {canNativeShare && (
              <button type="button" onClick={nativeShare} className={tile}>
                <Share2 /> {t.shareVia}
              </button>
            )}
            <a href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noopener noreferrer" className={tile}>
              <MessageCircle /> {t.whatsapp}
            </a>
            <a href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(plain)}`} className={tile}>
              <Mail /> {t.email}
            </a>
            <button type="button" onClick={copyText} className={tile}>
              {done === 'text' ? <Check /> : <ClipboardList />} {done === 'text' ? t.textCopied : t.copyText}
            </button>
            <button type="button" onClick={print} className={tile}>
              <Printer /> {t.print}
            </button>
            <button type="button" onClick={() => setShowQr((v) => !v)} className={cn(tile, showQr && 'bg-muted')} aria-expanded={showQr}>
              <QrCode /> {t.qr}
            </button>
          </div>

          {showQr && (
            <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border border-border p-4 text-center">
              <div className="size-48 rounded-lg bg-white p-3 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
              <p className="max-w-xs text-xs text-muted-foreground">{t.qrHint}</p>
              <Button size="sm" variant="outline" onClick={downloadQr}>
                <Download /> {t.downloadQr}
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={downloadCsv}
            className="mt-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <SheetIcon className="size-4" /> {t.csv}
          </button>
        </Sheet>
      )}
    </>
  )
}
