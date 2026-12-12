// Resolving books to Open Library works. A work is the book independent of
// edition or translation, so the Dutch and German "Toverberg" share one id.

export interface WorkCandidate {
  /** Open Library work id, e.g. "OL45883W"; null when not found */
  workId: string | null
  title: string
  author: string
  coverUrl: string | null
  year: number | null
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
