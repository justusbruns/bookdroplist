'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2 } from 'lucide-react'
import StatusPicker from '../../StatusPicker'
import { Button } from '../../ui/Button'
import { api, errorText } from '@/lib/client'
import type { Status } from '@/lib/status'
import type { EditMode } from '@/lib/types'

/** Name, description, default status and who may add books. Owner only. */
export default function ListDetailsForm({
  slug,
  initial,
  defaultStatus,
  onDefaultStatus,
  showStatus,
  onError,
}: {
  slug: string
  initial: { title: string; description: string | null; editMode: EditMode; isPublic: boolean }
  defaultStatus: Status
  onDefaultStatus: (s: Status) => void
  /** Automatic lists ("Heb ik", "Gezocht") keep their status */
  showStatus: boolean
  onError: (message: string | null) => void
}) {
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description ?? '')
  const [openEdit, setOpenEdit] = useState(initial.editMode === 'anyone_with_link')
  const [isPublic, setIsPublic] = useState(initial.isPublic)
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
          defaultStatus,
          editMode: openEdit ? 'anyone_with_link' : 'owner',
          isPublic,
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
          placeholder="Bijvoorbeeld: ophalen in het weekend"
        />
      </div>
      {showStatus && (
        <div>
          <p className="mb-2 text-sm font-medium">Standaard voor alle boeken</p>
          <StatusPicker value={defaultStatus} onChange={onDefaultStatus} />
        </div>
      )}
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3">
        <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="mt-0.5 size-5 accent-primary" />
        <span className="text-sm">
          <span className="font-medium">Op mijn profielpagina</span>
          <span className="block text-muted-foreground">Iedereen ziet deze lijst op je openbare pagina. Zonder vinkje vindt alleen wie de link heeft hem.</span>
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3">
        <input type="checkbox" checked={openEdit} onChange={(e) => setOpenEdit(e.target.checked)} className="mt-0.5 size-5 accent-primary" />
        <span className="text-sm">
          <span className="font-medium">Iedereen met de link mag aanvullen</span>
          <span className="block text-muted-foreground">Handig voor een minibieb of een gedeelde kast. Je kunt het altijd terugdraaien.</span>
        </span>
      </label>
      <Button type="submit" disabled={saving}>
        {saving ? <Loader2 className="animate-spin" /> : <Check />} {saved ? 'Opgeslagen' : 'Opslaan'}
      </Button>
    </form>
  )
}
