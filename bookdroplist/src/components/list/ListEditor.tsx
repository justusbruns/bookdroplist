'use client'

import { useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { ActionList, ActionRow } from '../ui/ActionList'
import { useSave } from '../ui/Settings'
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
  },
  {
    error: 'Something went wrong',
    confirmDelete: (title: string, n: number) => `Delete “${title}” with ${n === 1 ? '1 book' : `${n} books`}?`,
    cannotUndo: 'This can’t be undone.',
    cancel: 'Cancel',
    yesDelete: 'Yes, delete',
    deleteList: 'Delete list',
  },
)

export interface EditorList {
  slug: string
  title: string
  description: string | null
  locationKind: LocationKind
  locationName: string | null
  hasLocation: boolean
}

/** The owner's edit page: every part saves by itself. Adding books happens on the list and with the camera. */
export default function ListEditor({ list, entries: initial, children }: {
  list: EditorList
  entries: EditorEntry[]
  /** Who sees the list and who joins in */
  children?: ReactNode
}) {
  const router = useRouter()
  const t = useT(m)
  const books = useSave()
  const [entries, setEntries] = useState(initial)
  const [deleting, setDeleting] = useState<'ask' | 'busy' | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  async function removeEntry(id: string) {
    const ok = await books.run(() => api(`/api/entries/${id}`, { method: 'DELETE' }))
    if (ok) setEntries((prev) => prev.filter((e) => e.id !== id))
  }

  // The new order shows at once and is saved in the background; a failure puts the old one back
  // Saves run one after another, so quick clicks land in the order they were made
  const saving = useRef<Promise<unknown>>(Promise.resolve())
  const { run } = books
  function reorder(next: EditorEntry[]) {
    const before = entries
    setEntries(next)
    saving.current = saving.current.then(async () => {
      const ok = await run(() => api(`/api/lists/${list.slug}/order`, { method: 'PUT', body: { ids: next.map((e) => e.id) } }))
      if (!ok) setEntries(before)
    })
  }

  async function deleteList() {
    setDeleting('busy')
    setDeleteError(null)
    try {
      await api(`/api/lists/${list.slug}`, { method: 'DELETE' })
      router.push('/')
      router.refresh()
    } catch (err) {
      setDeleteError(errorText(err, t.error))
      setDeleting(null)
    }
  }

  return (
    <div className="space-y-8">
      <ListDetailsForm slug={list.slug} initial={list} />
      {children}
      <LocationSection slug={list.slug} initial={{ kind: list.locationKind, name: list.locationName, set: list.hasLocation }} />
      <EntryList entries={entries} onRemove={removeEntry} onReorder={reorder} state={books.state} />

      <section>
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
          <ActionList>
            <ActionRow tone="destructive" onClick={() => setDeleting('ask')}>
              <Trash2 /> {t.deleteList}
            </ActionRow>
          </ActionList>
        )}
        {deleteError && <p className="mt-2 text-sm text-destructive">{deleteError}</p>}
      </section>
    </div>
  )
}
