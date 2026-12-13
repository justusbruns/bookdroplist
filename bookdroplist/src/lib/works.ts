import 'server-only'
import { normalizeIsbn } from './isbn'
import { DAY, fetchJson, withParams } from './http'
import { nearWord, normalize, personName, repairTitle, sameTitle } from './text'
import { googleBooks, googleQuery, inventaireIsbn, inventaireWorks } from './sources'
import type { WorkCandidate } from './types'

// Resolving books to Open Library works. A work is the book independent of
// edition or translation, so the Dutch and German "Toverberg" share one id.

const OL = 'https://openlibrary.org'
const FIELDS = 'key,title,author_name,cover_i,first_publish_year'

const coverById = (id: number) => `https://covers.openlibrary.org/b/id/${id}-M.jpg`
const coverByIsbn = (isbn: string) => `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`

/** Open Library's cover for an ISBN, only when it has one (it answers 404 otherwise) */
async function isbnCover(isbn: string): Promise<string | null> {
  const url = coverByIsbn(isbn)
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(4000) })
    return res.status < 400 ? url : null
  } catch {
    return null
  }
}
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
            author: personName(doc.author_name?.[0]),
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
export async function olResolve(title: string, author?: string): Promise<WorkCandidate | null> {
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

/** The first candidate that is this book: same title, and same author when both are known */
function sameBook(title: string, author: string | undefined, list: WorkCandidate[]): WorkCandidate | undefined {
  const surname = author ? normalize(author).split(' ').pop() : undefined
  return list.find(
    (c) =>
      sameTitle(c.title, title) &&
      (!surname || !c.author || normalize(c.author).split(' ').some((w) => nearWord(w, surname))),
  )
}

/**
 * A book read from a photo. Open Library gives the work id that ties
 * translations together; Google Books and Inventaire fill in a missing cover,
 * or stand in when Open Library does not know the book at all.
 */
export async function resolveWork(title: string, author?: string): Promise<WorkCandidate | null> {
  const [ol, byAuthor] = await Promise.all([olResolve(title, author), googleBooks(googleQuery(title, author), 8)])
  if (ol?.coverUrl) return ol
  // A misread author ("Lejo Siepe") finds nothing with inauthor: try the title alone
  const google = byAuthor.length || !author ? byAuthor : await googleBooks(googleQuery(title), 8)
  // Of the editions Google knows, one with a cover first
  const withCover = (list: WorkCandidate[]) => [...list.filter((c) => c.coverUrl), ...list.filter((c) => !c.coverUrl)]
  const other =
    sameBook(ol?.title ?? title, author, withCover(google)) ??
    sameBook(ol?.title ?? title, author, withCover(await inventaireWorks([title, author].filter(Boolean).join(' '), 3)))
  if (!ol) return other ?? null
  return { ...ol, coverUrl: other?.coverUrl ?? null }
}

/** Inventaire also returns popular works that merely share a word with the query */
function titleInQuery(title: string, q: string): boolean {
  const query = new Set(normalize(q).split(' '))
  const words = normalize(title).split(' ').filter((w) => w.length > 2)
  return words.length > 0 && words.filter((w) => query.has(w)).length / words.length >= 0.6
}

const bookKey = (w: WorkCandidate) => `${normalize(w.title)}|${normalize(w.author).split(' ').pop() ?? ''}`

/**
 * Free search for the "add a missing book" box: Open Library first, then what
 * only Google Books knows; Inventaire when both find little.
 */
export async function searchWorks(query: string, limit = 10): Promise<WorkCandidate[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const isbn = normalizeIsbn(q)
  if (isbn) {
    const work = await lookupIsbn(isbn)
    return work ? [work] : []
  }

  // Inventaire is slower; asked at the same time, used when the others find little
  const inv = inventaireWorks(q, 5)
  const [ol, google] = await Promise.all([olSearch({ q }, 8), googleBooks(q, 8)])
  const results: WorkCandidate[] = []
  const add = (extra: WorkCandidate[]) => {
    const byKey = new Map(results.map((r) => [bookKey(r), r]))
    for (const e of extra) {
      const known = byKey.get(bookKey(e))
      if (known) known.coverUrl ??= e.coverUrl
      else {
        results.push(e)
        byKey.set(bookKey(e), e)
      }
    }
  }
  // The same book twice (two Open Library works for one title) shows once
  add(ol.map((h) => ({ ...h, title: repairTitle(h.title, q) })))
  add(google)
  if (results.length < 3) add((await inv).filter((w) => titleInQuery(w.title, q)))
  return results.slice(0, limit)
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
    author: personName(author?.name),
    coverUrl: cover ? coverById(cover) : null,
    year: yearIn(ed.publish_date),
    isbn,
  }
}

/**
 * A book from its ISBN (scanned barcode). The OL edition gives the title as
 * printed (a Dutch translation, say), the OL search hit gives the work; both
 * are asked at once, with Google Books for a missing cover or an ISBN Open
 * Library does not know. Inventaire is the last resort; the Open Library
 * cover by ISBN the fallback image.
 */
export async function lookupIsbn(input: string): Promise<WorkCandidate | null> {
  const isbn = normalizeIsbn(input)
  if (!isbn) return null
  const [edition, [hit], [google]] = await Promise.all([
    olEdition(isbn),
    olSearch({ isbn }, 1),
    googleBooks(`isbn:${isbn}`, 1),
  ])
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
      : google
        ? { ...google, isbn }
        : await inventaireIsbn(isbn)
  return found && { ...found, coverUrl: found.coverUrl ?? google?.coverUrl ?? (await isbnCover(isbn)) }
}
