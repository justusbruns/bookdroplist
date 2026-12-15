import 'server-only'
import { normalizeIsbn } from './isbn'
import { DAY, fetchJson, withParams } from './http'
import { USER_AGENT } from './brand'
import { nearWord, normalize, personName, repairTitle, sameTitle } from './text'
import { appleBooks, googleBooks, googleQuery, inventaireIsbn, inventaireWorks } from './sources'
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

/**
 * The cover Dutch public libraries show (NBD Biblion), 500 pixels wide. It
 * knows most books sold in the Netherlands, also those without a cover at
 * Open Library or Google; for an unknown ISBN it answers with an empty image.
 */
const biblionUrl = (isbn: string) =>
  `https://cover.biblion.nl/coverlist.dll?doctype=morebutton&bibliotheek=oba&style=0&ppn=&isbn=${isbn}&size=500`

/**
 * The cover the German National Library shows (from the German book trade's
 * catalogue): German and many other European books Biblion does not know
 */
const dnbUrl = (isbn: string) => `https://portal.dnb.de/opac/mvb/cover?isbn=${isbn}`

/** The address, when it gives a real picture (not an empty one or an error page) */
async function imageAt(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(5000) })
    const body = res.ok && res.headers.get('content-type')?.startsWith('image/jpeg') ? await res.arrayBuffer() : null
    return body && body.byteLength > 1000 ? url : null
  } catch {
    return null
  }
}

/**
 * A cover for one of a book's ISBNs (its editions): the Dutch libraries' first,
 * which is the sharpest, then the German library's, then Open Library's
 */
export async function coverForIsbns(isbns: (string | null | undefined)[]): Promise<string | null> {
  for (const isbn of [...new Set(isbns.filter((i): i is string => !!i))].slice(0, 4)) {
    const found = await Promise.all([imageAt(biblionUrl(isbn)), imageAt(dnbUrl(isbn)), isbnCover(isbn)])
    const cover = found.find(Boolean)
    if (cover) return cover
  }
  return null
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

/**
 * Whether a found book's author fits the one read: a name in common
 * ("Ottolenghi & Goh" and "Yotam Ottolenghi"), or either unknown. A long
 * title that is exactly the same needs no author: the one read from a
 * spine is sometimes the translator's ("Begrafenis in Berlijn").
 */
export function authorFits(read: string | undefined, found: string | null | undefined, title: string, foundTitle: string): boolean {
  const names = read ? normalize(read).split(' ').filter((w) => w.length > 2) : []
  if (!names.length || !found) return true
  if (normalize(found).split(' ').some((w) => names.some((n) => nearWord(w, n)))) return true
  return normalize(title) === normalize(foundTitle) && normalize(title).split(' ').length >= 3
}

/** The candidates that are this book: same title, and an author that fits */
function sameBooks(title: string, author: string | undefined, list: WorkCandidate[]): WorkCandidate[] {
  return list.filter((c) => sameTitle(c.title, title) && authorFits(author, c.author, title, c.title))
}

/**
 * "Published by DK": what a reader takes from the spine of a travel guide or
 * a map is its publisher, not a person
 */
export function publisherIn(author?: string | null): string | null {
  return author?.match(/^published by\s+(.+)$/i)?.[1]?.split('/')[0].trim() || null
}

const GUIDE_WORDS = ['eyewitness', 'travel', 'guide', 'guides', 'top', '10', 'pocket', 'city', 'map', 'pull', 'out', 'the', 'and', 'en', 'und', 'y', 'reisgids', 'capitool', 'vis', 'a']

/**
 * A book known by its publisher, like a travel guide: "London" by DK is "DK
 * Eyewitness London". A candidate has all the title's words, and the
 * publisher in its title or author, so "London Bridges" does not count.
 */
async function resolveByPublisher(title: string, publisher: string): Promise<WorkCandidate | null> {
  const q = `${publisher} ${title}`
  const [ol, google] = await Promise.all([olSearch({ q }, 8), googleBooks(q, 8)])
  const want = normalize(title).split(' ').filter(Boolean)
  const marks = normalize(publisher).split(' ').filter((w) => w.length > 1 && !['travel', 'publishing', 'books'].includes(w))
  // Besides the title, only the publisher's and a guide's own words: "DK
  // Eyewitness Travel Barcelona", not "Österreich Reisetagebuch"
  const allowed = new Set([...want, ...marks, ...GUIDE_WORDS])
  const fits = (c: WorkCandidate) => {
    const has = normalize(c.title).split(' ')
    const about = normalize(`${c.title} ${c.author}`).split(' ')
    return want.every((w) => has.includes(w)) && has.every((w) => allowed.has(w)) && marks.some((m) => about.includes(m))
  }
  const found = [...ol, ...google].filter(fits)
  return found.find((c) => c.coverUrl) ?? found[0] ?? null
}

/** The first candidate that is this book */
const sameBook = (title: string, author: string | undefined, list: WorkCandidate[]) => sameBooks(title, author, list)[0]

/**
 * A book read from a photo. Open Library gives the work id that ties
 * translations together; Google Books and Inventaire fill in a missing cover,
 * or stand in when Open Library does not know the book at all. When none of
 * them has a cover, the ISBNs Google knows for the book find one.
 */
export async function resolveWork(title: string, author?: string): Promise<WorkCandidate | null> {
  const publisher = publisherIn(author)
  if (publisher) return resolveByPublisher(title, publisher)
  const [best, byAuthor] = await Promise.all([olResolve(title, author), googleBooks(googleQuery(title, author), 8)])
  // Open Library's best hit can be another book ("Sweet Revenge" for Ottolenghi's
  // "Sweet"): one by someone else does not count, so the other sources get a turn
  const ol = best && authorFits(author, best.author, title, best.title) ? best : null
  if (ol?.coverUrl) return ol
  // A misread author ("Lejo Siepe") finds nothing with inauthor: try the title alone
  const google = byAuthor.length || !author ? byAuthor : await googleBooks(googleQuery(title), 8)
  // Of the editions Google knows, one with a cover first
  const withCover = (list: WorkCandidate[]) => [...list.filter((c) => c.coverUrl), ...list.filter((c) => !c.coverUrl)]
  const name = ol?.title ?? title
  let other =
    sameBook(name, author, withCover(google)) ??
    sameBook(name, author, withCover(await inventaireWorks([title, author].filter(Boolean).join(' '), 3)))
  const editions = sameBooks(name, author, google)
  if (!other?.coverUrl) {
    const cover = await coverForIsbns([other?.isbn, ...editions.map((e) => e.isbn)])
    if (cover) other = { ...(other ?? editions[0]), coverUrl: cover }
  }
  // An ISBN to keep with the book, so later lookups can ask by edition
  const isbn = ol?.isbn ?? other?.isbn ?? editions.find((e) => e.isbn)?.isbn ?? null
  // The e-book's cover, as a last resort
  if (!other?.coverUrl) {
    const ebook = sameBook(name, author, (await appleBooks([title, author].filter(Boolean).join(' '))).filter((c) => c.coverUrl))
    if (ebook) other = other ? { ...other, coverUrl: ebook.coverUrl } : ebook
  }
  if (!ol) return other ? { ...other, isbn } : null
  return { ...ol, coverUrl: other?.coverUrl ?? null, isbn }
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
  const shown = results.slice(0, limit)
  // The first books without a cover: one by ISBN, else the e-book's
  const ebooks = shown.some((w) => !w.coverUrl) ? appleBooks(q, 8) : Promise.resolve([])
  await Promise.all(
    shown
      .filter((w) => !w.coverUrl && w.isbn)
      .slice(0, 4)
      .map(async (w) => {
        w.coverUrl = await coverForIsbns([w.isbn])
      }),
  )
  const ebookCovers = new Map((await ebooks).filter((e) => e.coverUrl).map((e) => [bookKey(e), e.coverUrl]))
  for (const w of shown) w.coverUrl ??= ebookCovers.get(bookKey(w)) ?? null
  return shown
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
  return found && { ...found, coverUrl: found.coverUrl ?? google?.coverUrl ?? (await coverForIsbns([isbn])) }
}
