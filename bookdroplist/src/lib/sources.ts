import 'server-only'
import { personName } from './text'
import { normalizeIsbn } from './isbn'
import { DAY, fetchJson, withParams } from './http'
import type { WorkCandidate } from './types'

// Book sources besides Open Library. Google Books knows most Dutch ISBNs and
// has covers for them, but only answers with our own API key. Inventaire
// (Wikidata) needs no key and has covers for many Dutch works. Apple Books
// sells many books as e-books, usually with the printed book's cover.

const yearIn = (s?: string) => {
  const y = s?.match(/\d{4}/)?.[0]
  return y ? Number(y) : null
}

interface GoogleVolume {
  volumeInfo?: {
    title?: string
    subtitle?: string
    authors?: string[]
    publishedDate?: string
    imageLinks?: { thumbnail?: string; smallThumbnail?: string }
    industryIdentifiers?: { type: string; identifier: string }[]
  }
}

function fromGoogle(v: GoogleVolume): WorkCandidate | null {
  const info = v.volumeInfo
  if (!info?.title) return null
  const isbn13 = info.industryIdentifiers?.find((i) => i.type === 'ISBN_13')?.identifier
  const cover = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail
  return {
    workId: null,
    title: info.title,
    author: personName(info.authors?.[0]),
    // Without the page curl, over https
    coverUrl: cover ? cover.replace(/^http:/, 'https:').replace('&edge=curl', '') : null,
    year: yearIn(info.publishedDate),
    isbn: isbn13 ? normalizeIsbn(isbn13) : null,
  }
}

export const hasGoogleBooks = () => !!process.env.GOOGLE_BOOKS_API_KEY

/**
 * Google Books search. With GOOGLE_BOOKS_API_KEY it uses that key's quota;
 * without, Google's shared anonymous quota, which can run out.
 */
export async function googleBooks(q: string, limit = 5): Promise<WorkCandidate[]> {
  const key = process.env.GOOGLE_BOOKS_API_KEY
  if (!q.trim()) return []
  const data = await fetchJson<{ items?: GoogleVolume[] }>(
    withParams('https://www.googleapis.com/books/v1/volumes', {
      q,
      maxResults: String(limit),
      printType: 'books',
      ...(key ? { key } : {}),
    }),
    { revalidate: DAY },
  )
  return (data?.items ?? []).flatMap((v) => fromGoogle(v) ?? [])
}

export const googleQuery = (title: string, author?: string) =>
  [`intitle:${title}`, author ? `inauthor:${author}` : ''].filter(Boolean).join(' ')

const INV = 'https://inventaire.io'
const invImage = (path?: string) => (path ? `${INV}/img/entities/300x450/${path.replace('/img/entities/', '')}` : null)

interface InvResult {
  uri: string
  label?: string
  description?: string
  image?: string
}

/**
 * Inventaire work search. Results carry a Dutch description like "roman van
 * Gerard Reve", which is where the author comes from.
 */
export async function inventaireWorks(q: string, limit = 5): Promise<WorkCandidate[]> {
  if (!q.trim()) return []
  const data = await fetchJson<{ results?: InvResult[] }>(
    withParams(`${INV}/api/search`, { types: 'work', search: q, lang: 'nl', limit: String(limit) }),
    { revalidate: DAY },
  )
  return (data?.results ?? []).flatMap((r) =>
    r.label
      ? [
          {
            workId: null,
            title: r.label,
            author: r.description?.match(/\b(?:van|by|von|de)\s+([\p{Lu}][^,;()]+)$/u)?.[1]?.trim() ?? '',
            coverUrl: invImage(r.image),
            year: null,
          },
        ]
      : [],
  )
}

interface InvEntity {
  type?: string
  claims?: Record<string, (string | number)[]>
  labels?: Record<string, string>
  image?: { url?: string }
}

async function invEntities(uris: string[]): Promise<Record<string, InvEntity>> {
  const data = await fetchJson<{ entities?: Record<string, InvEntity>; redirects?: Record<string, string> }>(
    withParams(`${INV}/api/entities/by-uris`, { uris: uris.join('|') }),
  )
  const entities = data?.entities ?? {}
  // Look-ups by ISBN come back under the edition's own uri
  for (const [from, to] of Object.entries(data?.redirects ?? {})) if (entities[to]) entities[from] = entities[to]
  return entities
}

/** An edition by ISBN on Inventaire, with its author from the work */
export async function inventaireIsbn(isbn: string): Promise<WorkCandidate | null> {
  const uri = `isbn:${isbn}`
  const entities = await invEntities([uri])
  const edition = entities[uri] ?? Object.values(entities).find((e) => e.type === 'edition')
  const title = edition?.claims?.['wdt:P1476']?.[0]
  if (!edition || typeof title !== 'string') return null

  let author = ''
  const workUri = edition.claims?.['wdt:P629']?.[0]
  if (typeof workUri === 'string') {
    const work = (await invEntities([workUri]))[workUri]
    const authorUri = work?.claims?.['wdt:P50']?.[0]
    if (typeof authorUri === 'string') {
      const person = (await invEntities([authorUri]))[authorUri]
      author = person?.labels?.nl ?? person?.labels?.en ?? Object.values(person?.labels ?? {})[0] ?? ''
    }
  }
  const date = edition.claims?.['wdt:P577']?.[0]
  return {
    workId: null,
    title,
    author,
    coverUrl: invImage(edition.image?.url),
    year: typeof date === 'string' ? yearIn(date) : null,
    isbn,
  }
}

interface AppleBook {
  trackName?: string
  artistName?: string
  artworkUrl100?: string
  releaseDate?: string
}

/**
 * Apple Books' e-books (no key needed). The artwork comes as a 100 pixel
 * thumbnail; the same address gives 600 pixels.
 */
export async function appleBooks(q: string, limit = 5): Promise<WorkCandidate[]> {
  if (!q.trim()) return []
  const data = await fetchJson<{ results?: AppleBook[] }>(
    withParams('https://itunes.apple.com/search', { term: q, media: 'ebook', country: 'nl', limit: String(limit) }),
    { revalidate: DAY },
  )
  return (data?.results ?? []).flatMap((r) =>
    r.trackName
      ? [
          {
            workId: null,
            title: r.trackName,
            author: personName(r.artistName?.split(/\s*[&,]\s*/)[0]),
            coverUrl: r.artworkUrl100?.replace(/\/\d+x\d+bb\.(jpg|png)$/, '/600x600bb.jpg') ?? null,
            year: yearIn(r.releaseDate),
          },
        ]
      : [],
  )
}
