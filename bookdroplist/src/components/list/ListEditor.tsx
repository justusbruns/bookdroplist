'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { Button, LinkButton } from '../ui/Button'
import Alert from '../ui/Alert'
import AddBooks from './editor/AddBooks'
import ListDetailsForm from './editor/ListDetailsForm'
import LocationSection from './editor/LocationSection'
import EntryList from './editor/EntryList'
import { api, errorText } from '@/lib/client'
import type { EditorEntry, LocationKind } from '@/lib/types'

export interface EditorList {
  slug: string
  title: string
  description: string | null
  isPublic: boolean
  locationKind: LocationKind
  locationName: string | null
  hasLocation: boolean
}

/** The owner's edit page: add and remove books, name, visibility and location */
export default function ListEditor({ list, entries: initial }: { list: EditorList; entries: EditorEntry[] }) {
  const router = useRouter()
  const [entries, setEntries] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function removeEntry(id: string) {
    setError(null)
    try {
      await api(`/api/entries/${id}`, { method: 'DELETE' })
      setEntries((prev) => prev.filter((e) => e.id !== id))
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function deleteList() {
    if (!confirm('Deze lijst definitief verwijderen?')) return
    try {
      await api(`/api/lists/${list.slug}`, { method: 'DELETE' })
      router.push('/')
      router.refresh()
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <div className="space-y-10">
      {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
      {notice && <Alert tone="notice" onClose={() => setNotice(null)}>{notice}</Alert>}

      <AddBooks
        slug={list.slug}
        onError={setError}
        onAdded={(fresh, message) => {
          setEntries(fresh)
          setNotice(message)
          router.refresh()
        }}
      />

      <ListDetailsForm slug={list.slug} initial={list} onError={setError} />
      <LocationSection
        slug={list.slug}
        initial={{ kind: list.locationKind, name: list.locationName, set: list.hasLocation }}
        onError={setError}
        onNotice={setNotice}
      />

      <EntryList entries={entries} onRemove={removeEntry} />

      <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-between">
        <Button variant="ghost" onClick={deleteList} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
          <Trash2 /> Lijst verwijderen
        </Button>
        <LinkButton href={`/l/${list.slug}`}>Klaar</LinkButton>
      </div>
    </div>
  )
}
