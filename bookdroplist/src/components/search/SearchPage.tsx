'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Bike, Crosshair, Loader2, MapPin, Search } from 'lucide-react'
import { Button } from '../ui/Button'
import BookCover from '../BookCover'
import StatusBadge from '../StatusBadge'
import { api, currentPosition, errorText, geocode } from '@/lib/client'
import { isStatus } from '@/lib/status'
import { bookCount } from '@/lib/text'
import type { SearchResult } from '@/lib/types'
import type { MapSpot } from './ResultsMap'

const ResultsMap = dynamic(() => import('./ResultsMap'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-muted" />,
})

type Point = { lat: number; lng: number; label: string }

export default function SearchPage({ initialQuery = '' }: { initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery)
  const [place, setPlace] = useState('')
  const [me, setMe] = useState<Point | null>(null)
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(query: string, point: Point | null) {
    if (query.trim().length < 2 && !point) return
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ q: query.trim() })
      if (point) {
        params.set('lat', String(point.lat))
        params.set('lng', String(point.lng))
      }
      const { results } = await api<{ results: SearchResult[] }>(`/api/search?${params}`)
      setResults(results)
    } catch (err) {
      setError(errorText(err, 'Zoeken lukte niet'))
    } finally {
      setLoading(false)
    }
  }

  async function locate() {
    setLoading(true)
    setError(null)
    try {
      const p = { ...(await currentPosition()), label: 'Mijn locatie' }
      setMe(p)
      await run(q, p)
    } catch (err) {
      setLoading(false)
      setError(errorText(err))
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    let point = me
    const typed = place.trim()
    if (typed && typed !== me?.label) {
      setLoading(true)
      try {
        const { lat, lng } = await geocode(typed)
        point = { lat, lng, label: typed }
        setMe(point)
      } catch {
        setLoading(false)
        return setError('Die plaats of postcode vonden we niet')
      }
    }
    run(q, point)
  }

  const spots = useMemo<MapSpot[]>(() => {
    const by = new Map<string, MapSpot>()
    for (const r of results ?? []) {
      const s = by.get(r.list_slug)
      if (s) s.count++
      else
        by.set(r.list_slug, {
          slug: r.list_slug,
          name: r.list_name,
          kind: r.location_kind,
          lat: r.latitude,
          lng: r.longitude,
          count: 1,
          minutes: r.cycling_minutes,
        })
    }
    return [...by.values()]
  }, [results])

  return (
    <div>
      <form onSubmit={submit} className="card space-y-3 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Welk boek zoek je? Titel of schrijver" className="input pl-9" aria-label="Zoekterm" />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder={me ? me.label : 'Postcode of plaats'} className="input pl-9" aria-label="Postcode of plaats" />
          </div>
          <Button type="button" variant="outline" onClick={locate} disabled={loading}><Crosshair /> Mijn locatie</Button>
          <Button type="submit" disabled={loading}>{loading ? <Loader2 className="animate-spin" /> : <Search />} Zoeken</Button>
        </div>
      </form>

      {error && <p className="mt-4 text-sm text-destructive">{error}</p>}

      {results && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
          <div className="order-2 lg:order-1">
            <p className="mb-3 text-sm text-muted-foreground">
              {results.length === 0 ? 'Niets gevonden. Probeer een andere titel of een grotere buurt.' : `${bookCount(results.length)}${me ? ', dichtstbij eerst' : ''}`}
            </p>
            {results.length > 0 && (
              <ul className="divide-y rounded-lg border bg-card">
                {results.map((r) => (
                  <li key={r.entry_id}>
                    <Link href={`/l/${r.list_slug}`} className="flex items-center gap-3 px-3 py-3 hover:bg-muted">
                      <BookCover title={r.title} author={r.author} coverUrl={r.cover_url} flat className="w-11 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 font-medium">{r.title}</p>
                        <p className="line-clamp-1 text-sm text-muted-foreground">{r.author}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {isStatus(r.status) && <StatusBadge status={r.status} price={r.price} />}
                          <span className="line-clamp-1">{r.list_name}{r.location_name ? ` · ${r.location_name}` : ''}</span>
                        </div>
                      </div>
                      {r.cycling_minutes !== null && (
                        <span className="flex shrink-0 flex-col items-center text-primary">
                          <Bike className="size-4" />
                          <span className="text-sm font-semibold">{r.cycling_minutes} min</span>
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {spots.length > 0 && (
            <div className="order-1 h-72 overflow-hidden rounded-lg border lg:sticky lg:top-24 lg:order-2 lg:h-[520px]">
              <ResultsMap spots={spots} me={me} />
            </div>
          )}
        </div>
      )}

      {!results && (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Zoek op titel, of zet alleen je locatie om te zien wat er in de buurt te leen, te koop of weg te geven is.
        </p>
      )}
    </div>
  )
}
