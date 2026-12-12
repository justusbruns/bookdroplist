'use client'

import { useRef, useState, useSyncExternalStore } from 'react'
import { ClipboardPaste, FileUp, Link2 } from 'lucide-react'
import Sheet from '../ui/Sheet'
import { Button } from '../ui/Button'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    tooBig: 'Dit bestand is te groot (meer dan 4 MB)',
    notGoodreads: 'Dit is geen Goodreads-export. Kies het bestand goodreads_library_export.csv.',
    title: 'Link of tekst',
    intro:
      'Een artikel met boekentips, een lijst op Goodreads of Open Library. Staat het artikel achter een betaalmuur? Kopieer dan de tekst en plak die hier.',
    placeholder: 'https://… of de tekst zelf',
    paste: 'Plakken',
    find: 'Boeken zoeken',
    pickCsv: 'Goodreads-export kiezen (.csv)',
    csvHint: 'Op Goodreads: My Books → Import and export → Export Library. Je hele bibliotheek in één keer.',
  },
  {
    tooBig: 'This file is too large (more than 4 MB)',
    notGoodreads: 'This is not a Goodreads export. Choose the file goodreads_library_export.csv.',
    title: 'Link or text',
    intro:
      'An article with book tips, a list on Goodreads or Open Library. Is the article behind a paywall? Copy the text and paste it here.',
    placeholder: 'https://… or the text itself',
    paste: 'Paste',
    find: 'Find books',
    pickCsv: 'Choose a Goodreads export (.csv)',
    csvHint: 'On Goodreads: My Books → Import and export → Export Library. Your whole library in one go.',
  },
)

/**
 * Paste a link (an article, a Goodreads list, an Open Library list) or the
 * text itself, or pick a Goodreads export (.csv). On submit the sheet closes
 * and the books come in on the checklist.
 */
const noop = () => () => {}

export default function LinkSheet({ onRead, onClose }: { onRead: (input: string) => void; onClose: () => void }) {
  const t = useT(m)
  const [input, setInput] = useState('')
  const [fileError, setFileError] = useState<string | null>(null)
  const csvInput = useRef<HTMLInputElement>(null)
  // Known only in the browser; false on the server, so the first render matches
  const canPaste = useSyncExternalStore(
    noop,
    () => !!navigator.clipboard?.readText,
    () => false,
  )
  const clean = input.trim()

  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) setInput(text.trim())
    } catch {
      /* not allowed: typing or long-press paste still works */
    }
  }

  async function pickFile(file: File | undefined) {
    setFileError(null)
    if (!file) return
    if (file.size > 4_000_000) return setFileError(t.tooBig)
    const text = await file.text()
    if (!/Book Id/.test(text.slice(0, 500))) {
      return setFileError(t.notGoodreads)
    }
    onRead(text)
  }

  return (
    <Sheet label={t.title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (clean) onRead(clean)
        }}
      >
        <h2 className="flex items-center gap-2 pr-8 font-serif text-xl font-semibold">
          <Link2 className="size-5 text-primary" /> {t.title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.intro}
        </p>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          rows={4}
          autoFocus
          maxLength={60_000}
          placeholder={t.placeholder}
          aria-label={t.title}
          className="input mt-4 h-auto resize-y py-2"
        />
        <div className="mt-3 flex gap-2">
          {canPaste && (
            <Button type="button" variant="outline" size="lg" onClick={paste}>
              <ClipboardPaste /> {t.paste}
            </Button>
          )}
          <Button type="submit" size="lg" className="flex-1" disabled={!clean}>
            {t.find}
          </Button>
        </div>
      </form>
      <div className="mt-5 border-t pt-4">
        <button
          type="button"
          onClick={() => csvInput.current?.click()}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
        >
          <FileUp className="size-4" /> {t.pickCsv}
        </button>
        <p className="text-xs text-muted-foreground">
          {t.csvHint}
        </p>
        {fileError && <p className="mt-2 text-sm text-destructive">{fileError}</p>}
        <input
          ref={csvInput}
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            pickFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
    </Sheet>
  )
}
