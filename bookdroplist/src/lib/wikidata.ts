import 'server-only'
import { fetchJson, withParams } from './http'
import { normalize } from './text'

// Wikidata work items carry labels in many languages, so they link a Dutch
// "De Toverberg" to "Der Zauberberg" and "The Magic Mountain" (Q212898),
// which Open Library keeps as separate works. We query Wikidata through
// Inventaire (CC0, built on Wikidata): it searches works by label and is
// more forgiving with rate limits for a small app than the Wikidata API.
const INVENTAIRE = 'https://inventaire.io/api'

export interface WikidataWork {
  qid: string
  /** The work's title in every language Wikidata has, for search */
  labels: string[]
  /** Open Library work ids Wikidata maps to this work (P648) */
  olWorkIds: string[]
  authors: string[]
  year: number | null
}

interface SearchResult {
  uri: string
  label?: string
  description?: string
}

interface Entity {
  labels?: Record<string, string>
  claims?: Record<string, string[]>
}

function get<T>(path: string, params: Record<string, string>): Promise<T | null> {
  return fetchJson<T>(withParams(`${INVENTAIRE}/${path}`, params))
}

async function entities(uris: string[], attributes: string): Promise<Record<string, Entity>> {
  if (!uris.length) return {}
  const data = await get<{ entities?: Record<string, Entity> }>('entities', {
    action: 'by-uris',
    uris: uris.join('|'),
    attributes,
  })
  return data?.entities ?? {}
}

// Labels we keep for search: languages people here are likely to type
const LANGS = ['nl', 'en', 'de', 'fr', 'es', 'it', 'pt', 'sv', 'da', 'no', 'pl', 'fy']

const STOP = new Set(['de', 'het', 'een', 'der', 'die', 'das', 'den', 'the', 'a', 'an', 'of', 'van', 'le', 'la', 'les', 'el'])

function tokens(s: string): string[] {
  return normalize(s).split(' ').filter((t) => t && !STOP.has(t))
}

/** 1 for the same title (ignoring articles and accents), else token overlap (Dice) */
function titleSimilarity(a: string, b: string): number {
  const ta = tokens(a.split(/[:(]/)[0])
  const tb = tokens(b.split(/[:(]/)[0])
  if (!ta.length || !tb.length) return 0
  if (ta.join(' ') === tb.join(' ')) return 1
  const sb = new Set(tb)
  const shared = ta.filter((t) => sb.has(t)).length
  return (2 * shared) / (ta.length + tb.length)
}

/** Surname-level match: spines often show only the surname */
function authorMatches(read: string, names: string[]): boolean {
  const want = tokens(read).filter((t) => t.length > 2)
  if (!want.length) return false
  const have = new Set(names.flatMap(tokens))
  return want.some((t) => have.has(t))
}

function isUnknownAuthor(author?: string | null): boolean {
  return !author || /^(unknown|onbekend)/i.test(author.trim())
}

/**
 * The Wikidata work for a title (+ author) read from a photo or typed in.
 * Only accepted when the author matches too: label search ranks by
 * popularity, so "Het boek van de thee" alone would find "Of Thee I Sing".
 */
export async function findWikidataWork(title: string, author?: string | null): Promise<WikidataWork | null> {
  const t = title.trim()
  if (t.length < 2) return null
  // "Published by DK": a publisher, not an author (travel guides and the like)
  if (author && /^published by\b/i.test(author.trim())) return null
  const unknown = isUnknownAuthor(author)
  // Without an author, a one-word title ("Stockholm") is too ambiguous
  if (unknown && tokens(t).length < 2) return null
  const search = await get<{ results?: SearchResult[] }>('search', {
    types: 'work',
    search: t,
    lang: 'nl',
    limit: '8',
  })
  const results = (search?.results ?? []).filter((r) => r.uri?.startsWith('wd:'))
  if (!results.length) return null

  const works = await entities(results.map((r) => r.uri), 'labels|claims')
  const candidates = results
    .map((r) => {
      const e = works[r.uri]
      if (!e) return null
      const labels = [...new Set(LANGS.map((l) => e.labels?.[l]).filter((l): l is string => !!l))]
      const sim = Math.max(0, ...labels.map((l) => titleSimilarity(t, l)))
      return { uri: r.uri, e, labels, sim, description: r.description ?? '' }
    })
    .filter((c): c is NonNullable<typeof c> => !!c && c.sim >= 0.85)
  if (!candidates.length) return null

  const authorUris = [...new Set(candidates.flatMap((c) => c.e.claims?.['wdt:P50'] ?? []))]
  const people = await entities(authorUris, 'labels')
  const authorsOf = (c: (typeof candidates)[number]) =>
    (c.e.claims?.['wdt:P50'] ?? []).flatMap((u) => {
      const l = people[u]?.labels ?? {}
      return [...new Set(LANGS.map((k) => l[k]).filter((n): n is string => !!n))].slice(0, 3)
    })

  const scored = candidates
    .map((c) => {
      const names = authorsOf(c)
      // The description ("boek van Multatuli") catches pen names
      const byAuthor = !unknown && authorMatches(author!, [...names, c.description])
      return { c, names, byAuthor, score: c.sim + (byAuthor ? 1 : 0) }
    })
    .filter((s) => (unknown ? s.c.sim === 1 : s.byAuthor))
    .sort((a, b) => b.score - a.score)

  // Without an author only accept an exact title that is also the top search hit
  const best = unknown ? scored.find((s) => s.c.uri === candidates[0].uri) : scored[0]
  if (!best) return null

  const yearClaim = best.c.e.claims?.['wdt:P577']?.[0]
  const year = yearClaim ? Number.parseInt(yearClaim, 10) : NaN
  return {
    qid: best.c.uri.slice(3),
    labels: best.c.labels,
    olWorkIds: (best.c.e.claims?.['wdt:P648'] ?? []).filter((id) => /^OL\d+W$/.test(id)),
    authors: best.names,
    year: Number.isFinite(year) ? year : null,
  }
}

export interface WorkFacts {
  /** Genres in Dutch where Wikidata has a Dutch label, else English */
  genres: string[]
  /** Open Library work ids Wikidata maps to this work */
  olWorkIds: string[]
  /** Article titles on the Dutch and English Wikipedia */
  wikipedia: { nl?: string; en?: string }
}

/** Genre and links for a work we already matched to Wikidata */
export async function workFacts(qid: string): Promise<WorkFacts | null> {
  const uri = `wd:${qid}`
  const work = (await entities([uri], 'claims|sitelinks'))[uri] as
    | (Entity & { sitelinks?: Record<string, { title: string }> })
    | undefined
  if (!work) return null
  const genreUris = (work.claims?.['wdt:P136'] ?? []).slice(0, 4)
  const genreLabels = await entities(genreUris, 'labels')
  return {
    genres: genreUris.flatMap((u) => {
      const l = genreLabels[u]?.labels
      const label = l?.nl ?? l?.en
      return label ? [label] : []
    }),
    olWorkIds: (work.claims?.['wdt:P648'] ?? []).filter((id) => /^OL\d+W$/.test(id)),
    wikipedia: { nl: work.sitelinks?.nlwiki?.title, en: work.sitelinks?.enwiki?.title },
  }
}
