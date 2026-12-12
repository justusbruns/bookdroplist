'use client'

import { useEffect, useRef, useState } from 'react'
import { Search, Plus, Loader2 } from 'lucide-react'
import BookCover from './BookCover'

export interface WorkCandidate {
  workId: string | null
  title: string
  author: string
  coverUrl: string | null
  year: number | null
  isbn?: string | null
}

/** Search Open Library by title, author or ISBN and pick a book */
export default function BookSearch({
  onPick,
  autoFocus = false,
  placeholder = 'Titel, schrijver of ISBN',
}: {
  onPick: (w: WorkCandidate) => void
  autoFocus?: boolean
  placeholder?: string
}) {
  const [q, setQ] = useState('')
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
        const res = await fetch(`/api/works/search?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        const data = await res.json()
        setResults(data.works ?? [])
      } catch {
        /* aborted or offline */
      } finally {
        setLoading(false)
      }
    }, 350)
    return () => controller.abort()
  }, [q])

  const manual = q.trim()
  const shown = manual.length >= 2 ? results : []

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          className="input pl-9"
          aria-label="Zoek een boek"
        />
        {loading && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>
      {(shown.length > 0 || manual.length >= 2) && (
        <ul className="mt-2 max-h-80 divide-y overflow-auto rounded-lg border bg-card">
          {shown.map((w) => (
            <li key={(w.workId ?? '') + w.title}>
              <button
                type="button"
                onClick={() => {
                  onPick(w)
                  setQ('')
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted"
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
          {!loading && manual.length >= 2 && (
            <li>
              <button
                type="button"
                onClick={() => {
                  onPick({ workId: null, title: manual, author: '', coverUrl: null, year: null })
                  setQ('')
                }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm text-primary hover:bg-muted"
              >
                <Plus className="size-4" /> Voeg &ldquo;{manual}&rdquo; toe zoals getypt
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
