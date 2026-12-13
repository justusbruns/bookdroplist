'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, MessageSquareText, Pencil } from 'lucide-react'
import { Button } from '../ui/Button'
import { ActionRow } from '../ui/ActionList'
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

/** The note shown above the actions */
export function NoteBox({ note }: { note: string | null }) {
  if (!note) return null
  return (
    <div className="mt-4 flex items-start gap-3 rounded-xl bg-secondary px-4 py-3 text-sm">
      <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" />
      <p className="flex-1 whitespace-pre-line">{note}</p>
    </div>
  )
}

/** The action row that adds or edits the note; it opens into a form in place */
export function NoteAction({ entryId, note, onSaved }: { entryId: string; note: string | null; onSaved: (note: string | null) => void }) {
  const t = useT(m)
  const router = useRouter()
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
      onSaved(r.note)
      setDraft(null)
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.failed))
    } finally {
      setBusy(false)
    }
  }

  if (draft === null) {
    return (
      <ActionRow onClick={() => setDraft(note ?? '')}>
        {note ? <Pencil /> : <MessageSquareText />} {note ? t.edit : t.add}
      </ActionRow>
    )
  }

  return (
    <form onSubmit={save} className="space-y-2 p-3">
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
