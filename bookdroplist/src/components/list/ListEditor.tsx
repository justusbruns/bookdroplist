'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { Button, LinkButton } from '../ui/Button'
import Alert from '../ui/Alert'
import AddBooks from './editor/AddBooks'
import ListDetailsForm from './editor/ListDetailsForm'
import LocationSection from './editor/LocationSection'
import EntryList, { type EntryPatch } from './editor/EntryList'
import { api, errorText } from '@/lib/client'
import type { Status } from '@/lib/status'
import type { AutoKind, EditMode, EditorEntry, LocationKind } from '@/lib/types'

export interface EditorList {
  slug: string
  title: string
  description: string | null
  defaultStatus: Status
  editMode: EditMode
  isPublic: boolean
  locationKind: LocationKind
  locationName: string | null
  hasLocation: boolean
  isOwner: boolean
  autoKind: AutoKind | null
}

/** A price as typed ("4,50") to a number, or null when cleared */
function parsePrice(price: string | null | undefined): number | null {
  return price ? Number(price.replace(',', '.')) : null
}

/**
 * The edit page. Anyone who may edit can add books; the owner also changes
 * the list's details, location and per-book status, price and removal.
 */
export default function ListEditor({ list, entries: initial }: { list: EditorList; entries: EditorEntry[] }) {
  const router = useRouter()
  const [entries, setEntries] = useState(initial)
  const [defaultStatus, setDefaultStatus] = useState(list.defaultStatus)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function updateEntry(id: string, patch: EntryPatch) {
    setError(null)
    try {
      await api(`/api/entries/${id}`, { method: 'PATCH', body: patch })
      setEntries((prev) =>
        prev.map((e) =>
          e.id !== id
            ? e
            : {
                ...e,
                ...(patch.status !== undefined && { ownStatus: patch.status }),
                ...(patch.price !== undefined && { price: parsePrice(patch.price) }),
              },
        ),
      )
    } catch (err) {
      setError(errorText(err))
    }
  }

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

      {list.isOwner && (
        <>
          <ListDetailsForm
            slug={list.slug}
            initial={list}
            defaultStatus={defaultStatus}
            onDefaultStatus={setDefaultStatus}
            showStatus={!list.autoKind}
            onError={setError}
          />
          <LocationSection
            slug={list.slug}
            initial={{ kind: list.locationKind, name: list.locationName, set: list.hasLocation }}
            onError={setError}
            onNotice={setNotice}
          />
        </>
      )}

      <EntryList
        entries={entries}
        defaultStatus={defaultStatus}
        isOwner={list.isOwner}
        onUpdate={updateEntry}
        onRemove={removeEntry}
      />

      <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-between">
        {list.isOwner ? (
          <Button variant="ghost" onClick={deleteList} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 /> Lijst verwijderen
          </Button>
        ) : (
          <span />
        )}
        <LinkButton href={`/l/${list.slug}`}>Klaar</LinkButton>
      </div>
    </div>
  )
}
