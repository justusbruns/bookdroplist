'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2 } from 'lucide-react'
import { Button } from '../../ui/Button'
import { api, errorText } from '@/lib/client'
import DescriptionInput from '../DescriptionInput'
import { messages } from '@/lib/i18n'
import { useT } from '../../i18n/LocaleProvider'

const m = messages(
  {
    error: 'Er ging iets mis',
    list: 'Lijst',
    name: 'Naam',
    description: 'Korte beschrijving',
    optional: '(optioneel)',
    onProfile: 'Op mijn profielpagina',
    onProfileHint: 'Iedereen ziet deze lijst op je openbare pagina. Zonder vinkje vindt alleen wie de link heeft hem.',
    saved: 'Opgeslagen',
    save: 'Opslaan',
  },
  {
    error: 'Something went wrong',
    list: 'List',
    name: 'Name',
    description: 'Short description',
    optional: '(optional)',
    onProfile: 'On my profile page',
    onProfileHint: 'Everyone sees this list on your public page. Unticked, only people with the link can find it.',
    saved: 'Saved',
    save: 'Save',
  },
)

/** Name, description and whether the list shows on the profile page */
export default function ListDetailsForm({
  slug,
  initial,
  onError,
}: {
  slug: string
  initial: { title: string; description: string | null; isPublic: boolean }
  onError: (message: string | null) => void
}) {
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description ?? '')
  const [isPublic, setIsPublic] = useState(initial.isPublic)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const t = useT(m)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    onError(null)
    try {
      await api(`/api/lists/${slug}`, {
        method: 'PATCH',
        body: {
          title,
          description: description.trim() || null,
          isPublic,
        },
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      router.refresh()
    } catch (err) {
      onError(errorText(err, t.error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h2 className="section-title">{t.list}</h2>
      <div>
        <label htmlFor="title" className="mb-1 block text-sm font-medium">{t.name}</label>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" maxLength={120} required />
      </div>
      <div>
        <label htmlFor="desc" className="mb-1 block text-sm font-medium">
          {t.description} <span className="font-normal text-muted-foreground">{t.optional}</span>
        </label>
        <DescriptionInput id="desc" value={description} onChange={setDescription} />
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3">
        <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="mt-0.5 size-5 accent-primary" />
        <span className="text-sm">
          <span className="font-medium">{t.onProfile}</span>
          <span className="block text-muted-foreground">{t.onProfileHint}</span>
        </span>
      </label>
      <Button type="submit" disabled={saving}>
        {saving ? <Loader2 className="animate-spin" /> : <Check />} {saved ? t.saved : t.save}
      </Button>
    </form>
  )
}
