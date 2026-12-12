// Resolving books to Open Library works. A work is the book independent of
// edition or translation, so the Dutch and German "Toverberg" share one id.

import { normalizeIsbn } from './isbn'

export interface WorkCandidate {
  /** Open Library work id, e.g. "OL45883W"; null when not found */
  workId: string | null
  title: string
  author: string
  coverUrl: string | null
  year: number | null
  /** Set when found through a scanned or typed ISBN */
  isbn?: string | null
}

interface OLDoc {
  key?: string
  title?: string
  author_name?: string[]
  cover_i?: number
  first_publish_year?: number
}

const OL = 'https://openlibrary.org/search.json'
const FIELDS = 'key,title,author_name,cover_i,first_publish_year'
const HEADERS = { 'User-Agent': 'Leesplank/1.0 (book list app)' }

function toCandidate(doc: OLDoc): WorkCandidate | null {
  if (!doc.key || !doc.title) return null
  return {
    workId: doc.key.replace('/works/', ''),
    title: doc.title,
    author: doc.author_name?.[0] ?? '',
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
    year: doc.first_publish_year ?? null,
  }
}

async function olSearch(params: Record<string, string>, limit: number): Promise<WorkCandidate[]> {
  const url = new URL(OL)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  url.searchParams.set('fields', FIELDS)
  url.searchParams.set('limit', String(limit))
  try {
    const res = await fetch(url, { headers: HEADERS, next: { revalidate: 86400 } })
    if (!res.ok) return []
    const data = (await res.json()) as { docs?: OLDoc[] }
    return (data.docs ?? []).map(toCandidate).filter((c): c is WorkCandidate => !!c)
  } catch {
    return []
  }
}

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Best Open Library work for a title (+ author) read from a photo. Searching
 * with `q` matches edition titles in any language, so translations land on
 * the same work.
 */
export async function resolveWork(title: string, author?: string): Promise<WorkCandidate | null> {
  const isbn = title.replace(/[-\s]/g, '')
  if (/^(97[89])?\d{9}[\dX]$/i.test(isbn)) {
    const [hit] = await olSearch({ isbn }, 1)
    if (hit) return hit
  }

  const q = [title, author].filter(Boolean).join(' ')
  const hits = await olSearch({ q }, 5)
  if (hits.length === 0 && author) {
    const titleOnly = await olSearch({ title }, 5)
    hits.push(...titleOnly)
  }
  if (hits.length === 0) return null

  // Prefer a hit whose author shares a word with the photographed author
  const wantAuthor = author ? normalize(author).split(' ').filter((w) => w.length > 2) : []
  const scored = hits.map((h, i) => {
    const a = normalize(h.author)
    const authorMatch = wantAuthor.some((w) => a.includes(w)) ? 2 : 0
    const cover = h.coverUrl ? 0.5 : 0
    return { h, score: authorMatch + cover - i * 0.1 }
  })
  scored.sort((x, y) => y.score - x.score)
  return scored[0].h
}

/** Free search for the "add a missing book" box */
export async function searchWorks(query: string, limit = 8): Promise<WorkCandidate[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const isbn = q.replace(/[-\s]/g, '')
  if (/^(97[89])?\d{9}[\dX]$/i.test(isbn)) return olSearch({ isbn }, limit)
  return olSearch({ q }, limit)
}

interface OLEdition {
  title?: string
  subtitle?: string
  works?: { key: string }[]
  authors?: { key: string }[]
  covers?: number[]
  publish_date?: string
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: HEADERS, next: { revalidate: 604800 }, signal: AbortSignal.timeout(8000), ...init })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

/** Open Library edition record: often present when the search index has no hit */
async function olEdition(isbn: string): Promise<WorkCandidate | null> {
  const ed = await getJson<OLEdition>(`https://openlibrary.org/isbn/${isbn}.json`)
  if (!ed?.title) return null
  const authorKey = ed.authors?.[0]?.key
  const author = authorKey ? await getJson<{ name?: string }>(`https://openlibrary.org${authorKey}.json`) : null
  const year = ed.publish_date?.match(/\d{4}/)?.[0]
  const cover = ed.covers?.find((c) => c > 0)
  return {
    workId: ed.works?.[0]?.key?.replace('/works/', '') ?? null,
    title: ed.title,
    author: author?.name ?? '',
    coverUrl: cover ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : null,
    year: year ? Number(year) : null,
    isbn,
  }
}

interface GoogleVolume {
  volumeInfo?: {
    title?: string
    authors?: string[]
    publishedDate?: string
    imageLinks?: { thumbnail?: string }
  }
}

/** Google Books: best coverage of Dutch ISBNs, but only with our own API key */
async function googleBooks(isbn: string): Promise<WorkCandidate | null> {
  const key = process.env.GOOGLE_BOOKS_API_KEY
  if (!key) return null
  const data = await getJson<{ items?: GoogleVolume[] }>(
    `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&maxResults=1&key=${encodeURIComponent(key)}`,
  )
  const v = data?.items?.[0]?.volumeInfo
  if (!v?.title) return null
  const year = v.publishedDate?.match(/\d{4}/)?.[0]
  return {
    workId: null,
    title: v.title,
    author: v.authors?.[0] ?? '',
    coverUrl: v.imageLinks?.thumbnail?.replace(/^http:/, 'https:') ?? null,
    year: year ? Number(year) : null,
    isbn,
  }
}

/**
 * A book from its ISBN (scanned barcode). Open Library search first (gives
 * the work), then the OL edition record, then Google Books if configured.
 * Always returns the cover by ISBN as a fallback image.
 */
export async function lookupIsbn(input: string): Promise<WorkCandidate | null> {
  const isbn = normalizeIsbn(input)
  if (!isbn) return null
  // The edition gives the title as printed (a Dutch translation, say); the
  // search hit gives the work. Both at once.
  const [edition, [hit]] = await Promise.all([olEdition(isbn), olSearch({ isbn }, 1)])
  let found: WorkCandidate | null = null
  if (edition) {
    found = {
      ...edition,
      workId: edition.workId ?? hit?.workId ?? null,
      author: edition.author || hit?.author || '',
      coverUrl: edition.coverUrl ?? hit?.coverUrl ?? null,
      year: edition.year ?? hit?.year ?? null,
    }
  } else if (hit) {
    found = { ...hit, isbn }
  } else {
    found = await googleBooks(isbn)
  }
  if (!found) return null
  return {
    ...found,
    coverUrl: found.coverUrl ?? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`,
  }
}
