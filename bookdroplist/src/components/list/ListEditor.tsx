'use client'

import { useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { Button, LinkButton } from '../ui/Button'
import Alert from '../ui/Alert'
import ListDetailsForm from './editor/ListDetailsForm'
import LocationSection from './editor/LocationSection'
import EntryList from './editor/EntryList'
import { api, errorText } from '@/lib/client'
import type { EditorEntry, LocationKind } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    error: 'Er ging iets mis',
    confirmDelete: (title: string, n: number) => `„${title}” met ${n === 1 ? '1 boek' : `${n} boeken`} verwijderen?`,
    cannotUndo: 'Dit kan niet ongedaan worden gemaakt.',
    cancel: 'Annuleer',
    yesDelete: 'Ja, verwijder',
    deleteList: 'Lijst verwijderen',
    done: 'Klaar',
  },
  {
    error: 'Something went wrong',
    confirmDelete: (title: string, n: number) => `Delete “${title}” with ${n === 1 ? '1 book' : `${n} books`}?`,
    cannotUndo: 'This can’t be undone.',
    cancel: 'Cancel',
    yesDelete: 'Yes, delete',
    deleteList: 'Delete list',
    done: 'Done',
  },
)

export interface EditorList {
  slug: string
  title: string
  description: string | null
  isPublic: boolean
  locationKind: LocationKind
  locationName: string | null
  hasLocation: boolean
}

/** The owner's edit page: name, visibility, location, who keeps it and removing books. Adding happens on the list and with the camera. */
export default function ListEditor({ list, entries: initial, children }: {
  list: EditorList
  entries: EditorEntry[]
  /** More sections, after the location (who keeps the list) */
  children?: ReactNode
}) {
  const router = useRouter()
  const [deleting, setDeleting] = useState<'ask' | 'busy' | null>(null)
  const [entries, setEntries] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const t = useT(m)

  async function removeEntry(id: string) {
    setError(null)
    try {
      await api(`/api/entries/${id}`, { method: 'DELETE' })
      setEntries((prev) => prev.filter((e) => e.id !== id))
    } catch (err) {
      setError(errorText(err, t.error))
    }
  }

  // The new order shows at once and is saved in the background; a failure puts the old one back
  // Saves run one after another, so quick clicks land in the order they were made
  const saving = useRef<Promise<unknown>>(Promise.resolve())
  function reorder(next: EditorEntry[]) {
    const before = entries
    setEntries(next)
    setError(null)
    saving.current = saving.current.then(() =>
      api(`/api/lists/${list.slug}/order`, { method: 'PUT', body: { ids: next.map((e) => e.id) } }).catch((err) => {
        setEntries(before)
        setError(errorText(err, t.error))
      }),
    )
  }

  async function deleteList() {
    setDeleting('busy')
    try {
      await api(`/api/lists/${list.slug}`, { method: 'DELETE' })
      router.push('/')
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.error))
      setDeleting(null)
    }
  }

  return (
    <div className="space-y-10">
      {error && <Alert onClose={() => setError(null)}>{error}</Alert>}
      {notice && <Alert tone="notice" onClose={() => setNotice(null)}>{notice}</Alert>}

      <ListDetailsForm slug={list.slug} initial={list} onError={setError} />
      <LocationSection
        slug={list.slug}
        initial={{ kind: list.locationKind, name: list.locationName, set: list.hasLocation }}
        onError={setError}
        onNotice={setNotice}
      />
      {children}

      <EntryList entries={entries} onRemove={removeEntry} onReorder={reorder} />

      {deleting ? (
        <div role="alertdialog" aria-labelledby="delete-q" className="rounded-xl border border-destructive/40 bg-destructive/5 p-4">
          <p id="delete-q" className="font-medium">{t.confirmDelete(list.title, entries.length)}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t.cannotUndo}</p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" autoFocus onClick={() => setDeleting(null)} disabled={deleting === 'busy'}>
              {t.cancel}
            </Button>
            <Button variant="destructive" onClick={deleteList} disabled={deleting === 'busy'}>
              {deleting === 'busy' ? <Loader2 className="animate-spin" /> : <Trash2 />} {t.yesDelete}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col-reverse gap-3 border-t pt-6 sm:flex-row sm:justify-between">
          <Button variant="ghost" onClick={() => setDeleting('ask')} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
            <Trash2 /> {t.deleteList}
          </Button>
          <LinkButton href={`/l/${list.slug}`}>{t.done}</LinkButton>
        </div>
      )}
    </div>
  )
}
