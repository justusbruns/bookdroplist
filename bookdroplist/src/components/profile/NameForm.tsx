'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    saveFailed: 'Opslaan lukte niet',
    name: 'Naam',
    placeholder: 'Bijvoorbeeld: Sanne',
    saved: 'Opgeslagen',
    save: 'Opslaan',
    hint: 'Staat bij je lijsten en op je profielpagina. Je e-mailadres blijft verborgen.',
  },
  {
    saveFailed: 'Couldn’t save',
    name: 'Name',
    placeholder: 'For example: Sam',
    saved: 'Saved',
    save: 'Save',
    hint: 'Shown with your lists and on your profile page. Your email address stays hidden.',
  },
)

/** Your name, shown to list owners when you ask for a book */
export default function NameForm({ initial }: { initial: string | null }) {
  const t = useT(m)
  const router = useRouter()
  const [name, setName] = useState(initial ?? '')
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)
  const changed = name.trim() !== (initial ?? '')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setState('saving')
    setError(null)
    try {
      await api('/api/me/profile', { method: 'PATCH', body: { displayName: name } })
      setState('saved')
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.saveFailed))
      setState('idle')
    }
  }

  return (
    <form onSubmit={save}>
      <label htmlFor="display-name" className="mb-1 block text-sm font-medium">
        {t.name}
      </label>
      <div className="flex gap-2">
        <input
          id="display-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setState('idle')
          }}
          placeholder={t.placeholder}
          autoComplete="given-name"
          maxLength={60}
          className="input flex-1"
        />
        <Button type="submit" size="lg" disabled={!changed || state === 'saving'} className="px-4">
          {state === 'saving' ? <Loader2 className="animate-spin" /> : state === 'saved' && !changed ? <Check /> : null}
          {state === 'saved' && !changed ? t.saved : t.save}
        </Button>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {t.hint}
      </p>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  )
}
