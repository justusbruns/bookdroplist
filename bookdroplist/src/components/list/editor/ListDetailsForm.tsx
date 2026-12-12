'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2 } from 'lucide-react'
import { Button } from '../../ui/Button'
import { api, errorText } from '@/lib/client'

/** Name, description, source and whether the list shows on the profile page */
export default function ListDetailsForm({
  slug,
  initial,
  onError,
}: {
  slug: string
  initial: { title: string; description: string | null; isPublic: boolean; sourceUrl: string | null }
  onError: (message: string | null) => void
}) {
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description ?? '')
  const [isPublic, setIsPublic] = useState(initial.isPublic)
  const [sourceUrl, setSourceUrl] = useState(initial.sourceUrl ?? '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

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
          // Only when changed: an unchanged address keeps the page title stored with it
          ...(sourceUrl.trim() !== (initial.sourceUrl ?? '') && { sourceUrl: sourceUrl.trim() || null }),
        },
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      router.refresh()
    } catch (err) {
      onError(errorText(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h2 className="section-title">Lijst</h2>
      <div>
        <label htmlFor="title" className="mb-1 block text-sm font-medium">Naam</label>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" maxLength={120} required />
      </div>
      <div>
        <label htmlFor="desc" className="mb-1 block text-sm font-medium">
          Beschrijving <span className="font-normal text-muted-foreground">(optioneel)</span>
        </label>
        <textarea
          id="desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="input h-auto py-2"
          rows={2}
          maxLength={1000}
          placeholder="Bijvoorbeeld: de kast in de woonkamer"
        />
      </div>
      <div>
        <label htmlFor="source" className="mb-1 block text-sm font-medium">
          Bron <span className="font-normal text-muted-foreground">(optioneel)</span>
        </label>
        <input
          id="source"
          type="url"
          inputMode="url"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          className="input"
          maxLength={2000}
          placeholder="https://… het artikel of de lijst waar de boeken vandaan komen"
        />
      </div>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3">
        <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="mt-0.5 size-5 accent-primary" />
        <span className="text-sm">
          <span className="font-medium">Op mijn profielpagina</span>
          <span className="block text-muted-foreground">Iedereen ziet deze lijst op je openbare pagina. Zonder vinkje vindt alleen wie de link heeft hem.</span>
        </span>
      </label>
      <Button type="submit" disabled={saving}>
        {saving ? <Loader2 className="animate-spin" /> : <Check />} {saved ? 'Opgeslagen' : 'Opslaan'}
      </Button>
    </form>
  )
}
