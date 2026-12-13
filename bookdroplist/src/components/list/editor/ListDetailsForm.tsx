'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/client'
import DescriptionInput from '../DescriptionInput'
import { Section, useSave } from '../../ui/Settings'
import { messages } from '@/lib/i18n'
import { useT } from '../../i18n/LocaleProvider'

const m = messages(
  {
    title: 'Over de lijst',
    name: 'Naam',
    description: 'Korte beschrijving',
    optional: '(optioneel)',
  },
  {
    title: 'About the list',
    name: 'Name',
    description: 'Short description',
    optional: '(optional)',
  },
)

/** Name and description: saved when you leave the field */
export default function ListDetailsForm({ slug, initial }: {
  slug: string
  initial: { title: string; description: string | null }
}) {
  const router = useRouter()
  const t = useT(m)
  const { state, run } = useSave()
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description ?? '')
  // What is saved now: only a change is sent
  const stored = useRef({ title: initial.title, description: initial.description ?? '' })

  async function save() {
    const next = { title: title.trim(), description: description.trim() }
    if (!next.title) {
      setTitle(stored.current.title)
      return
    }
    if (next.title === stored.current.title && next.description === stored.current.description) return
    const ok = await run(() =>
      api(`/api/lists/${slug}`, { method: 'PATCH', body: { title: next.title, description: next.description || null } }),
    )
    if (ok) {
      stored.current = next
      router.refresh()
    }
  }

  return (
    <Section title={t.title} state={state}>
      <div className="space-y-4 p-4">
        <div>
          <label htmlFor="title" className="mb-1 block text-sm font-medium">{t.name}</label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="input"
            maxLength={120}
            required
          />
        </div>
        <div onBlur={save}>
          <label htmlFor="desc" className="mb-1 block text-sm font-medium">
            {t.description} <span className="font-normal text-muted-foreground">{t.optional}</span>
          </label>
          <DescriptionInput id="desc" value={description} onChange={setDescription} />
        </div>
      </div>
    </Section>
  )
}
