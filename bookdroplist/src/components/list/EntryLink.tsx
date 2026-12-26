'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Link2, Loader2, Pencil } from 'lucide-react'
import { Button } from '../ui/Button'
import { ActionRow } from '../ui/ActionList'
import { api, errorText } from '@/lib/client'
import { hostOf } from '@/lib/text'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

export type EntryLinkValue = { url: string; title: string | null } | null

const m = messages(
  {
    add: 'Link toevoegen',
    edit: 'Link aanpassen',
    placeholder: 'https://… je boekhandel, een recensie, een interview',
    hint: 'Een link over dit boek: waar je het koopt, of iets wat erover gaat.',
    save: 'Bewaar',
    remove: 'Weghalen',
    cancel: 'Annuleer',
    failed: 'Opslaan lukte niet',
  },
  {
    add: 'Add a link',
    edit: 'Edit link',
    placeholder: 'https://… your bookshop, a review, an interview',
    hint: 'A link about this book: where to buy it, or something about it.',
    save: 'Save',
    remove: 'Remove',
    cancel: 'Cancel',
    failed: 'Saving failed',
  },
)

/** The link shown above the actions: its page title, and the site it is on */
export function LinkBox({ link }: { link: EntryLinkValue }) {
  if (!link) return null
  const host = hostOf(link.url)
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
      className="mt-4 flex items-start gap-3 rounded-xl bg-secondary px-4 py-3 text-sm transition-colors hover:bg-secondary/70"
    >
      <Link2 className="mt-0.5 size-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium text-foreground">{link.title ?? host}</span>
        {link.title && <span className="block truncate text-xs text-muted-foreground">{host}</span>}
      </span>
    </a>
  )
}

/** The action row that adds, changes or removes the link; it opens into a form in place */
export function LinkAction({ entryId, link, onSaved }: { entryId: string; link: EntryLinkValue; onSaved: (link: EntryLinkValue) => void }) {
  const t = useT(m)
  const router = useRouter()
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(value: string) {
    setBusy(true)
    setError(null)
    try {
      const r = await api<{ link: EntryLinkValue }>(`/api/entries/${entryId}`, { method: 'PATCH', body: { link: value } })
      onSaved(r.link)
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
      <ActionRow onClick={() => setDraft(link?.url ?? '')}>
        {link ? <Pencil /> : <Link2 />} {link ? t.edit : t.add}
      </ActionRow>
    )
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save(draft)
      }}
      className="space-y-2 p-3"
    >
      <input
        autoFocus
        type="url"
        inputMode="url"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={500}
        placeholder={t.placeholder}
        className="input text-sm"
      />
      <p className="text-xs text-muted-foreground">{t.hint}</p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex items-center gap-2">
        {link && (
          <Button variant="ghost" size="sm" className="text-destructive" onClick={() => save('')} disabled={busy}>
            {t.remove}
          </Button>
        )}
        <span className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => setDraft(null)} disabled={busy}>
          {t.cancel}
        </Button>
        <Button type="submit" size="sm" disabled={busy || !draft.trim()}>
          {busy && <Loader2 className="animate-spin" />} {t.save}
        </Button>
      </div>
    </form>
  )
}
