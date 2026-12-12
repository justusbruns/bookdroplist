'use client'

import { useEffect, useRef, useState } from 'react'
import { Search, Plus, Loader2 } from 'lucide-react'
import BookCover from './BookCover'
import { api } from '@/lib/client'
import type { WorkCandidate } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useT } from './i18n/LocaleProvider'

const m = messages(
  {
    placeholder: 'Titel, schrijver of ISBN',
    search: 'Zoek een boek',
    addTyped: (q: string) => `Voeg “${q}” toe zoals getypt`,
  },
  {
    placeholder: 'Title, author or ISBN',
    search: 'Search for a book',
    addTyped: (q: string) => `Add “${q}” as typed`,
  },
)

/** Search Open Library, Google Books and Inventaire by title, author or ISBN and pick a book */
export default function BookSearch({
  onPick,
  autoFocus = false,
  placeholder,
  initialQuery = '',
}: {
  onPick: (w: WorkCandidate) => void
  autoFocus?: boolean
  placeholder?: string
  /** Search for this straight away, e.g. what was read from the spine */
  initialQuery?: string
}) {
  const t = useT(m)
  const [q, setQ] = useState(initialQuery)
  const [results, setResults] = useState<WorkCandidate[]>([])
  const [loading, setLoading] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    const query = q.trim()
    if (query.length < 2) return
    const controller = new AbortController()
    timer.current = setTimeout(async () => {
      setLoading(true)
      try {
        const { works } = await api<{ works: WorkCandidate[] }>(`/api/works/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        })
        setResults(works)
      } catch {
        /* aborted or offline */
      } finally {
        setLoading(false)
      }
    }, 350)
    return () => controller.abort()
  }, [q])

  const manual = q.trim()
  const searching = manual.length >= 2
  const shown = searching ? results : []

  function pick(w: WorkCandidate) {
    onPick(w)
    setQ('')
  }

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder ?? t.placeholder}
          className="input pl-9"
          aria-label={t.search}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>
      {searching && (
        <ul className="mt-2 max-h-80 divide-y overflow-auto rounded-lg border bg-card">
          {shown.map((w) => (
            <li key={(w.workId ?? '') + w.title}>
              <button
                type="button"
                onClick={() => pick(w)}
                className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted active:bg-muted"
              >
                <BookCover title={w.title} author={w.author} coverUrl={w.coverUrl} flat className="w-9 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-sm font-medium">{w.title}</span>
                  <span className="line-clamp-1 text-xs text-muted-foreground">
                    {[w.author, w.year].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Plus className="size-4 shrink-0 text-primary" />
              </button>
            </li>
          ))}
          {!loading && (
            <li>
              <button
                type="button"
                onClick={() => pick({ workId: null, title: manual, author: '', coverUrl: null, year: null })}
                className="flex min-h-12 w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-primary hover:bg-muted"
              >
                <Plus className="size-4" /> {t.addTyped(manual)}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
