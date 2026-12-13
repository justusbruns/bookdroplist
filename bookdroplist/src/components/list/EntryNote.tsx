'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, MessageSquareText, Pencil } from 'lucide-react'
import { Button } from '../ui/Button'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const NOTE_MAX = 280

const m = messages(
  {
    add: 'Notitie toevoegen',
    edit: 'Notitie aanpassen',
    placeholder: 'Bijvoorbeeld: aanrader! of: uitgeleend aan Sanne',
    save: 'Bewaar',
    cancel: 'Annuleer',
    failed: 'Opslaan lukte niet',
  },
  {
    add: 'Add a note',
    edit: 'Edit note',
    placeholder: 'For example: must read! or: lent to Sam',
    save: 'Save',
    cancel: 'Cancel',
    failed: 'Saving failed',
  },
)

/** A book's note on this list: shown to everyone, written by whoever keeps the list */
export default function EntryNote({ entryId, initial, canEdit }: { entryId: string; initial: string | null; canEdit: boolean }) {
  const t = useT(m)
  const router = useRouter()
  const [note, setNote] = useState(initial)
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (draft === null) return
    setBusy(true)
    setError(null)
    try {
      const r = await api<{ note: string | null }>(`/api/entries/${entryId}`, { method: 'PATCH', body: { note: draft } })
      setNote(r.note)
      setDraft(null)
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.failed))
    } finally {
      setBusy(false)
    }
  }

  if (draft !== null) {
    return (
      <form onSubmit={save} className="mt-4 space-y-2">
        <textarea
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={NOTE_MAX}
          rows={2}
          placeholder={t.placeholder}
          className="input h-auto min-h-16 resize-none py-2 text-sm"
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setDraft(null)} disabled={busy}>
            {t.cancel}
          </Button>
          <Button type="submit" size="sm" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />} {t.save}
          </Button>
        </div>
      </form>
    )
  }

  if (note) {
    return (
      <div className="mt-4 flex items-start gap-2 rounded-xl bg-secondary px-3 py-2.5 text-sm">
        <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="flex-1 whitespace-pre-line">{note}</p>
        {canEdit && (
          <button type="button" onClick={() => setDraft(note)} aria-label={t.edit} title={t.edit} className="rounded p-0.5 text-muted-foreground hover:text-foreground">
            <Pencil className="size-3.5" />
          </button>
        )}
      </div>
    )
  }

  return canEdit ? (
    <button type="button" onClick={() => setDraft('')} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <MessageSquareText className="size-4" /> {t.add}
    </button>
  ) : null
}
