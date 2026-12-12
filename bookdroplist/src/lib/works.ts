import 'server-only'
import { normalizeIsbn } from './isbn'
import { DAY, fetchJson, withParams } from './http'
import { normalize, repairTitle } from './text'
import type { WorkCandidate } from './types'

// Resolving books to Open Library works. A work is the book independent of
// edition or translation, so the Dutch and German "Toverberg" share one id.

const OL = 'https://openlibrary.org'
const FIELDS = 'key,title,author_name,cover_i,first_publish_year'

const coverById = (id: number) => `https://covers.openlibrary.org/b/id/${id}-M.jpg`
const coverByIsbn = (isbn: string) => `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`
const yearIn = (s?: string) => {
  const y = s?.match(/\d{4}/)?.[0]
  return y ? Number(y) : null
}

interface OLDoc {
  key?: string
  title?: string
  author_name?: string[]
  cover_i?: number
  first_publish_year?: number
}

async function olSearch(params: Record<string, string>, limit: number): Promise<WorkCandidate[]> {
  const data = await fetchJson<{ docs?: OLDoc[] }>(
    withParams(`${OL}/search.json`, { ...params, fields: FIELDS, limit: String(limit) }),
    { revalidate: DAY },
  )
  return (data?.docs ?? []).flatMap((doc) =>
    doc.key && doc.title
      ? [
          {
            workId: doc.key.replace('/works/', ''),
            title: doc.title,
            author: doc.author_name?.[0] ?? '',
            coverUrl: doc.cover_i ? coverById(doc.cover_i) : null,
            year: doc.first_publish_year ?? null,
          },
        ]
      : [],
  )
}

/**
 * Best Open Library work for a title (+ author) read from a photo. Searching
 * with `q` matches edition titles in any language, so translations land on
 * the same work.
 */
export async function resolveWork(title: string, author?: string): Promise<WorkCandidate | null> {
  const isbn = normalizeIsbn(title)
  if (isbn) {
    const [hit] = await olSearch({ isbn }, 1)
    if (hit) return hit
  }

  let hits = await olSearch({ q: [title, author].filter(Boolean).join(' ') }, 5)
  if (!hits.length && author) hits = await olSearch({ title }, 5)
  if (!hits.length) return null

  // Prefer a hit whose author shares a word with the photographed author,
  // then one with a cover, then the search order
  const wantAuthor = author ? normalize(author).split(' ').filter((w) => w.length > 2) : []
  const score = (h: WorkCandidate, i: number) =>
    (wantAuthor.some((w) => normalize(h.author).includes(w)) ? 2 : 0) + (h.coverUrl ? 0.5 : 0) - i * 0.1
  return hits.map((h, i) => ({ h, s: score(h, i) })).sort((a, b) => b.s - a.s)[0].h
}

/** Free search for the "add a missing book" box */
export async function searchWorks(query: string, limit = 8): Promise<WorkCandidate[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const isbn = normalizeIsbn(q)
  const hits = await olSearch(isbn ? { isbn } : { q }, limit)
  return isbn ? hits : hits.map((h) => ({ ...h, title: repairTitle(h.title, q) }))
}

interface OLEdition {
  title?: string
  works?: { key: string }[]
  authors?: { key: string }[]
  covers?: number[]
  publish_date?: string
}

/** Open Library edition record: the title as printed on this edition */
async function olEdition(isbn: string): Promise<WorkCandidate | null> {
  const ed = await fetchJson<OLEdition>(`${OL}/isbn/${isbn}.json`)
  if (!ed?.title) return null
  const authorKey = ed.authors?.[0]?.key
  const author = authorKey ? await fetchJson<{ name?: string }>(`${OL}${authorKey}.json`) : null
  const cover = ed.covers?.find((c) => c > 0)
  return {
    workId: ed.works?.[0]?.key?.replace('/works/', '') ?? null,
    title: ed.title,
    author: author?.name ?? '',
    coverUrl: cover ? coverById(cover) : null,
    year: yearIn(ed.publish_date),
    isbn,
  }
}

interface GoogleVolume {
  volumeInfo?: { title?: string; authors?: string[]; publishedDate?: string; imageLinks?: { thumbnail?: string } }
}

/** Google Books: best coverage of Dutch ISBNs, but only with our own API key */
async function googleBooks(isbn: string): Promise<WorkCandidate | null> {
  const key = process.env.GOOGLE_BOOKS_API_KEY
  if (!key) return null
  const data = await fetchJson<{ items?: GoogleVolume[] }>(
    withParams('https://www.googleapis.com/books/v1/volumes', { q: `isbn:${isbn}`, maxResults: '1', key }),
  )
  const v = data?.items?.[0]?.volumeInfo
  if (!v?.title) return null
  return {
    workId: null,
    title: v.title,
    author: v.authors?.[0] ?? '',
    coverUrl: v.imageLinks?.thumbnail?.replace(/^http:/, 'https:') ?? null,
    year: yearIn(v.publishedDate),
    isbn,
  }
}

/**
 * A book from its ISBN (scanned barcode). The OL edition gives the title as
 * printed (a Dutch translation, say), the OL search hit gives the work; both
 * are asked at once. Google Books only when neither knows the ISBN. The cover
 * by ISBN is the fallback image.
 */
export async function lookupIsbn(input: string): Promise<WorkCandidate | null> {
  const isbn = normalizeIsbn(input)
  if (!isbn) return null
  const [edition, [hit]] = await Promise.all([olEdition(isbn), olSearch({ isbn }, 1)])
  const found: WorkCandidate | null = edition
    ? {
        ...edition,
        workId: edition.workId ?? hit?.workId ?? null,
        author: edition.author || hit?.author || '',
        coverUrl: edition.coverUrl ?? hit?.coverUrl ?? null,
        year: edition.year ?? hit?.year ?? null,
      }
    : hit
      ? { ...hit, isbn }
      : await googleBooks(isbn)
  return found && { ...found, coverUrl: found.coverUrl ?? coverByIsbn(isbn) }
}
