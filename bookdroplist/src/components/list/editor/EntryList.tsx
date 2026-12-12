'use client'

import { Trash2 } from 'lucide-react'
import BookCover from '../../BookCover'
import { STATUSES, STATUS_LABEL, type Status } from '@/lib/status'
import { bookCount } from '@/lib/text'
import type { EditorEntry } from '@/lib/types'

export type EntryPatch = { status?: Status | null; price?: string | null }

/** The books on the list; the owner sets status and price per book */
export default function EntryList({
  entries,
  defaultStatus,
  isOwner,
  onUpdate,
  onRemove,
}: {
  entries: EditorEntry[]
  defaultStatus: Status
  isOwner: boolean
  onUpdate: (id: string, patch: EntryPatch) => void
  onRemove: (id: string) => void
}) {
  return (
    <section>
      <h2 className="section-title">{bookCount(entries.length)}</h2>
      <ul className="mt-3 divide-y rounded-lg border bg-card">
        {entries.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
            <BookCover title={e.title} author={e.author} coverUrl={e.coverUrl} flat className="w-9 shrink-0" />
            <div className="min-w-40 flex-1">
              <p className="line-clamp-1 text-sm font-medium">{e.title}</p>
              <p className="line-clamp-1 text-xs text-muted-foreground">{e.author}</p>
            </div>
            {isOwner && (
              <div className="ml-12 flex flex-1 items-center gap-2 sm:ml-0 sm:flex-none">
                <select
                  aria-label={`Status van ${e.title}`}
                  value={e.ownStatus ?? ''}
                  onChange={(ev) => onUpdate(e.id, { status: (ev.target.value || null) as Status | null })}
                  className="input h-9 min-w-0 flex-1 py-0 text-sm sm:w-auto sm:flex-none"
                >
                  <option value="">{STATUS_LABEL[defaultStatus]} (standaard)</option>
                  {STATUSES.filter((s) => s !== defaultStatus).map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
                {(e.ownStatus ?? defaultStatus) === 'sell' && (
                  <input
                    aria-label={`Prijs van ${e.title}`}
                    defaultValue={e.price ?? ''}
                    inputMode="decimal"
                    placeholder="€"
                    onBlur={(ev) => ev.target.value !== String(e.price ?? '') && onUpdate(e.id, { price: ev.target.value })}
                    className="input h-9 w-20 shrink-0 py-0 text-sm"
                  />
                )}
                  <button
                    type="button"
                    aria-label={`Verwijder ${e.title}`}
                    onClick={() => onRemove(e.id)}
                    className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
