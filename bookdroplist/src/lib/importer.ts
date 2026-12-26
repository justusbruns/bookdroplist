import 'server-only'
import type { Both } from './i18n'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { streamArray } from './gemini'
import { isbn10to13, isIsbn13 } from './isbn'
import { readPhotos, type Read } from './recognize'

// Books from a link or pasted text: an article with a list of books, a
// Goodreads shelf, an Open Library list, a bookshop page. What comes out is
// the same as from a photo (reads to match), plus ISBNs found on the page.

import { SITE_URL } from './brand'

const USER_AGENT = `Mozilla/5.0 (compatible; Rangeur/1.0; +${SITE_URL})`
const MAX_BYTES = 3 * 1024 * 1024
const MAX_REDIRECTS = 4
const MAX_TEXT = 40_000
const MAX_ISBNS = 60

/** Why an import can't go on, for the visitor, in both languages */
export class ImportError extends Error {
  constructor(public text: Both) {
    super(text.en)
  }
}

export interface KnownBook {
  title: string
  author: string
  isbn: string | null
  year: number | null
}

export interface Source {
  /** A name for the list: the page's title */
  title: string | null
  /** The page itself, after redirects; null for pasted text */
  url?: string | null
  /** Books named in the page or text, to be matched */
  reads: Read[]
  /** ISBN-13s on the page (links to shops, the text itself) */
  isbns: string[]
  /** Books that come complete (a Goodreads export): no matching needed */
  known?: KnownBook[]
}

// --- Fetching without letting anyone reach inside our network ---------------

function privateIp(ip: string): boolean {
  if (ip.startsWith('::ffff:')) ip = ip.slice(7)
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number)
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    )
  }
  const v6 = ip.toLowerCase()
  return v6 === '::' || v6 === '::1' || v6.startsWith('fc') || v6.startsWith('fd') || v6.startsWith('fe80')
}

/** Only public http(s) addresses on the usual ports */
async function checkUrl(url: URL): Promise<void> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new ImportError({ nl: 'Alleen gewone webadressen (http of https)', en: 'Only ordinary web addresses (http or https)' })
  if (url.username || url.password) throw new ImportError({ nl: 'Dit adres kan ik niet openen', en: 'I can\'t open this address' })
  if (url.port && url.port !== '80' && url.port !== '443') throw new ImportError({ nl: 'Dit adres kan ik niet openen', en: 'I can\'t open this address' })
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new ImportError({ nl: 'Dit adres kan ik niet openen', en: 'I can\'t open this address' })
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => [])
  if (!addresses.length) throw new ImportError({ nl: 'Deze website bestaat niet, of is nu niet bereikbaar', en: 'This website doesn\'t exist, or can\'t be reached right now' })
  if (addresses.some((a) => privateIp(a.address))) throw new ImportError({ nl: 'Dit adres kan ik niet openen', en: 'I can\'t open this address' })
}

/** GET a page: redirects checked one by one, a time limit and at most 3 MB */
async function fetchPage(start: URL): Promise<{ url: URL; body: string; type: string }> {
  let url = start
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await checkUrl(url)
    let res: Response
    try {
      res = await fetch(url, {
        redirect: 'manual',
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
          'Accept-Language': 'nl,en;q=0.8',
        },
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      })
    } catch {
      throw new ImportError({ nl: 'De pagina reageerde niet. Plak anders de tekst van het artikel.', en: 'The page didn\'t respond. Paste the text of the article instead.' })
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      url = new URL(res.headers.get('location')!, url)
      continue
    }
    if (!res.ok) {
      throw new ImportError(
        res.status === 401 || res.status === 403 || res.status === 429
          ? { nl: 'Deze website laat ons niet binnen. Kopieer de tekst van het artikel en plak die hier.', en: 'This website won\'t let us in. Copy the text of the article and paste it here.' }
          : res.status === 404
            ? { nl: 'Deze pagina bestaat niet (meer)', en: 'This page doesn\'t exist (anymore)' }
            : { nl: 'De pagina kon niet worden opgehaald. Plak anders de tekst.', en: 'The page could not be fetched. Paste the text instead.' },
      )
    }
    const type = res.headers.get('content-type') ?? ''
    if (!/html|xml|text\/plain|json/i.test(type)) throw new ImportError({ nl: 'Dit is geen webpagina. Een foto? Kies dan "Bestaande foto".', en: 'This isn\'t a web page. A photo? Then choose "Existing photo".' })

    // Read up to MAX_BYTES, then decode in the page's own character set
    const reader = res.body!.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      size += value.length
      if (size > MAX_BYTES) {
        await reader.cancel()
        break
      }
    }
    const bytes = Buffer.concat(chunks)
    const charset =
      /charset=["']?([\w-]+)/i.exec(type)?.[1] ??
      /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 4096).toString('latin1'))?.[1] ??
      'utf-8'
    let body: string
    try {
      body = new TextDecoder(charset.toLowerCase()).decode(bytes)
    } catch {
      body = new TextDecoder('utf-8').decode(bytes)
    }
    return { url, body, type }
  }
  throw new ImportError({ nl: 'Te veel doorverwijzingen', en: 'Too many redirects' })
}

// --- Reading HTML ----------------------------------------------------------------

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', eacute: 'é', egrave: 'è',
  euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', auml: 'ä', aacute: 'á', oacute: 'ó', ccedil: 'ç', szlig: 'ß',
}

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

function pageTitle(html: string): string | null {
  const og = /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1] ??
    /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:title["']/i.exec(html)?.[1]
  const raw = og ?? /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]
  if (!raw) return null
  // "De beste boeken van 2026 | NRC" → "De beste boeken van 2026"
  const title = decodeEntities(raw).replace(/\s+/g, ' ').trim().split(/\s[|–—·]\s|\s-\s(?=[^-]+$)/)[0].trim()
  return title.slice(0, 120) || null
}

/** schema.org Book entries in JSON-LD: shops and review sites name their books this way */
function jsonLdBooks(html: string): Read[] {
  const books: Read[] = []
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object' || books.length > 200) return
    if (Array.isArray(node)) return node.forEach(visit)
    const o = node as Record<string, unknown>
    const types = ([] as unknown[]).concat(o['@type'] ?? [])
    if (types.some((t) => t === 'Book') && typeof o.name === 'string') {
      const authors = ([] as unknown[]).concat(o.author ?? [])
      const author = authors
        .map((a) => (typeof a === 'string' ? a : (a as { name?: unknown })?.name))
        .filter((a): a is string => typeof a === 'string')
        .join(', ')
      books.push({ title: decodeEntities(o.name).trim(), author: decodeEntities(author).trim(), confidence: 0.95 })
    }
    Object.values(o).forEach(visit)
  }
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      visit(JSON.parse(m[1].trim()))
    } catch {
      /* broken JSON-LD */
    }
  }
  return books
}

/** ISBN-13s (and ISBN-10s turned into 13) in text and links */
export function findIsbns(text: string): string[] {
  const found = new Set<string>()
  for (const m of text.matchAll(/(?<![\d])97[89][-\s]?(?:\d[-\s]?){9}\d(?![\d])/g)) {
    const c = m[0].replace(/[-\s]/g, '')
    if (isIsbn13(c)) found.add(c)
  }
  // ISBN-10 only where it says so, or in an Amazon product link: bare 10-digit numbers are often something else
  for (const m of text.matchAll(/(?:ISBN(?:-10)?:?\s*|\/dp\/|\/gp\/product\/)(\d{9}[\dX])\b/gi)) {
    const c = isbn10to13(m[1])
    if (c) found.add(c)
  }
  return [...found].slice(0, MAX_ISBNS)
}

/** The readable part of a page as plain text, with line breaks where blocks end */
export function readableText(html: string): string {
  let h = html.replace(/<!--[\s\S]*?-->/g, '')
  h = h.replace(/<(script|style|noscript|svg|template|iframe|canvas|select|button)\b[\s\S]*?<\/\1>/gi, ' ')
  // The article itself when the page marks it; otherwise the body without its chrome
  const article = [...h.matchAll(/<(article|main)\b[\s\S]*?<\/\1>/gi)].map((m) => m[0]).sort((a, b) => b.length - a.length)[0]
  if (article && article.length > 1500) h = article
  h = h.replace(/<(nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, ' ')
  h = h
    .replace(/<(br|hr)\b[^>]*>/gi, '\n')
    .replace(/<\/?(p|div|li|ul|ol|h[1-6]|tr|td|th|table|section|blockquote|figure|figcaption|dt|dd)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  return decodeEntities(h)
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT)
}

// --- Special pages: lists that have a feed of their own ----------------------------

/** A Goodreads shelf (goodreads.com/review/list/<id>?shelf=…) via its RSS feed */
async function goodreadsShelf(url: URL): Promise<Source | null> {
  const id = /^\/review\/list\/(\d+)/.exec(url.pathname)?.[1]
  if (!/(^|\.)goodreads\.com$/.test(url.hostname) || !id) return null
  const shelf = url.searchParams.get('shelf') ?? 'read'
  const feed = new URL(`https://www.goodreads.com/review/list_rss/${id}`)
  feed.searchParams.set('shelf', shelf)
  // Goodreads switched its feeds off (2026); without one, explain the export
  const { body } = await fetchPage(feed).catch(() => {
    throw new ImportError(
      { nl: 'Goodreads laat persoonlijke planken alleen zien aan wie is ingelogd. Exporteer je boeken op Goodreads (My Books → Import and export) en kies het bestand hier.', en: 'Goodreads only shows personal shelves to people who are logged in. Export your books on Goodreads (My Books → Import and export) and choose the file here.' },
    )
  })
  const reads: Read[] = []
  const isbns: string[] = []
  for (const item of body.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const field = (name: string) =>
      decodeEntities((new RegExp(`<${name}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`).exec(item[1])?.[1] ?? '').trim())
    const isbn = field('isbn13')
    if (isIsbn13(isbn)) isbns.push(isbn)
    else if (field('title')) reads.push({ title: field('title'), author: field('author_name'), confidence: 0.95 })
  }
  if (!reads.length && !isbns.length) throw new ImportError({ nl: 'Deze Goodreads-plank is leeg of niet openbaar', en: 'This Goodreads shelf is empty or not public' })
  const title = decodeEntities(/<channel>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/.exec(body)?.[1] ?? '').trim()
  return { title: title || `Goodreads: ${shelf}`, reads, isbns: isbns.slice(0, MAX_ISBNS) }
}

/** An Open Library list (openlibrary.org/people/…/lists/OL…L) via its JSON */
async function openLibraryList(url: URL): Promise<Source | null> {
  const path = /^(\/people\/[^/]+\/lists\/OL\d+L)/.exec(url.pathname)?.[1]
  if (url.hostname !== 'openlibrary.org' || !path) return null
  const [list, seeds] = await Promise.all([
    fetchPage(new URL(`https://openlibrary.org${path}.json`)).then((r) => JSON.parse(r.body) as { name?: string }),
    fetchPage(new URL(`https://openlibrary.org${path}/seeds.json?limit=200`)).then(
      (r) => JSON.parse(r.body) as { entries?: { title?: string; url?: string }[] },
    ),
  ])
  const reads = (seeds.entries ?? [])
    .filter((e) => e.title && /\/(works|books)\//.test(e.url ?? ''))
    .map((e) => ({ title: e.title!, author: '', confidence: 0.95 }))
  return { title: list.name ?? null, reads, isbns: [] }
}

// --- A Goodreads export (My Books → Import and export) -----------------------------

/** Rows of a CSV text, quotes and line breaks inside quotes included */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field || row.length) rows.push([...row, field])
  return rows.filter((r) => r.some((f) => f.trim()))
}

const MAX_KNOWN = 1000

/** The books of a Goodreads export, or null when the text is not one */
export function goodreadsCsv(text: string): Source | null {
  const firstLine = text.slice(0, 2000).split(/\r?\n/)[0]
  if (!/Book Id/.test(firstLine) || !/\bTitle\b/.test(firstLine) || !/\bAuthor\b/.test(firstLine)) return null
  const [header, ...rows] = parseCsv(text)
  const col = (name: string) => header.findIndex((h) => h.trim() === name)
  const [title, author, isbn13, isbn10, year, original] = [
    col('Title'), col('Author'), col('ISBN13'), col('ISBN'), col('Year Published'), col('Original Publication Year'),
  ]
  if (title < 0) return null
  // Goodreads writes ISBNs as ="9780…" so spreadsheets keep them as text
  const cleanIsbn = (v: string | undefined) => {
    const digits = (v ?? '').replace(/[^\dX]/gi, '')
    return isIsbn13(digits) ? digits : isbn10to13(digits)
  }
  const known = rows
    .filter((r) => r[title]?.trim())
    .slice(0, MAX_KNOWN)
    .map((r) => {
      const y = Number(r[original] || r[year])
      return {
        // "Title (Series, #2)" → "Title"
        title: r[title].replace(/\s*\([^)]*#\d+(\.\d+)?\)\s*$/, '').trim().slice(0, 300),
        author: (r[author] ?? '').trim().slice(0, 200),
        isbn: cleanIsbn(r[isbn13]) ?? cleanIsbn(r[isbn10]),
        year: Number.isInteger(y) && y > 0 ? y : null,
      }
    })
  if (!known.length) throw new ImportError({ nl: 'In deze Goodreads-export staan geen boeken', en: 'There are no books in this Goodreads export' })
  return { title: 'Goodreads', reads: [], isbns: [], known }
}

// --- Gemini reads the text ---------------------------------------------------------

const PROMPT = `Below is the text of a web page or a pasted text. Find the books it is about.
Include: books the text lists, ranks, recommends, reviews or discusses as one of its subjects.
Leave out: magazines, films, TV series, podcasts, websites, and books only mentioned in passing (an author's earlier work in a biography line, "also by this author", ads, menus).
For each book give:
- title: the book's title (no series name, no subtitle unless it is part of how the book is known, no "by")
- author: the author's name, or "" if the text doesn't say
- confidence: 0.0-1.0; near 1 for books the text clearly presents as one of its books, around 0.5 for books it discusses but does not clearly list or recommend
At most 150 books, in the order the text gives them. If the text names no books, return [].
Answer with a JSON array of these objects.`

const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      author: { type: 'string' },
      confidence: { type: 'number' },
    },
    required: ['title', 'author', 'confidence'],
  },
}

export async function readText(text: string): Promise<Read[]> {
  const items = await streamArray<Partial<Read>>({
    parts: [{ text: PROMPT }, { text: `---\n${text.slice(0, MAX_TEXT)}` }],
    schema: SCHEMA,
  })
  return (items as Read[])
    .filter((b) => b && typeof b.title === 'string' && b.title.trim().length > 1)
    .map((b) => ({
      title: b.title.trim().slice(0, 300),
      author: (b.author || '').trim().slice(0, 200),
      confidence: Math.max(0, Math.min(1, Number(b.confidence) || 0)),
    }))
}

/** The same book twice (JSON-LD and the text, two mentions) counts once */
export function dedupeReads(reads: Read[]): Read[] {
  const best = new Map<string, Read>()
  for (const r of reads) {
    const k = r.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const prev = best.get(k)
    if (!prev || r.confidence > prev.confidence || (!prev.author && r.author)) best.set(k, { ...r, author: r.author || prev?.author || '' })
  }
  return [...best.values()]
}

/**
 * The title of a page someone links a book to (a shop, a review), to show
 * instead of the bare address; null when the page can't be read in time
 */
export async function linkTitle(url: URL): Promise<string | null> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000))
  const read = fetchPage(url)
    .then((page) => (/html|xml/i.test(page.type) ? pageTitle(page.body) : null))
    .catch(() => null)
  return Promise.race([read, timeout])
}

// --- A post on X (Twitter) ------------------------------------------------------

const TWEET_HOSTS = /^(?:www\.|mobile\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx)\.com$/
const MAX_TWEET_PHOTOS = 8
const MAX_PHOTO_BYTES = 8 * 1024 * 1024

interface FxTweet {
  text?: string
  author?: { name?: string; screen_name?: string }
  media?: { photos?: { url?: string }[] }
  quote?: FxTweet
}

/** A photo of a post, from X's own image server only */
async function tweetPhoto(address: string): Promise<File | null> {
  try {
    const url = new URL(address)
    if (url.protocol !== 'https:' || url.hostname !== 'pbs.twimg.com') return null
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10_000) })
    const type = res.headers.get('content-type') ?? ''
    if (!res.ok || !type.startsWith('image/')) return null
    const bytes = await res.arrayBuffer()
    return bytes.byteLength > 1000 && bytes.byteLength < MAX_PHOTO_BYTES ? new File([bytes], 'photo', { type }) : null
  } catch {
    return null
  }
}

/**
 * A post on X: the page itself needs JavaScript and a login, so its text and
 * photos come from FxTwitter's public API (the service behind fxtwitter.com
 * links). The text is read like an article, the photos like photos of books
 * (often covers, or a screenshot of a list); a quoted post counts too.
 */
async function tweet(url: URL): Promise<Source | null> {
  if (!TWEET_HOSTS.test(url.hostname)) return null
  const id = /\/status(?:es)?\/(\d{5,25})/.exec(url.pathname)?.[1]
  if (!id) return null
  const res = await fetch(`https://api.fxtwitter.com/status/${id}`, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  const post = res?.ok ? ((await res.json().catch(() => null)) as { tweet?: FxTweet } | null)?.tweet : null
  if (!post) {
    throw new ImportError({ nl: 'Deze post kon ik niet ophalen. Is hij openbaar? Maak anders een screenshot en kies "Bestaande foto".', en: 'I couldn\'t fetch this post. Is it public? Otherwise take a screenshot and choose "Existing photo".' })
  }
  const posts = [post, ...(post.quote ? [post.quote] : [])]
  const text = posts
    .map((p) => p.text?.trim())
    .filter(Boolean)
    .join('\n\n')
    .slice(0, MAX_TEXT)
  const photoUrls = posts.flatMap((p) => p.media?.photos ?? []).map((p) => p.url).filter((u): u is string => !!u)
  const photos = (await Promise.all(photoUrls.slice(0, MAX_TWEET_PHOTOS).map(tweetPhoto))).filter((f): f is File => !!f)

  const [fromPostText, fromPhotos] = await Promise.all([
    text.length >= 20 ? readText(text) : Promise.resolve([]),
    photos.length ? readPhotos(photos, () => {}).catch((error) => (console.error('Reading the photos of a post failed', error), [])) : Promise.resolve([]),
  ])
  const name = post.author?.name || (post.author?.screen_name ? `@${post.author.screen_name}` : null)
  const firstLine = post.text?.split('\n')[0]?.trim().replace(/https?:\/\/\S+/g, '').trim()
  return {
    title: (firstLine || (name ? `${name} op X` : null))?.slice(0, 120) ?? null,
    url: post.author?.screen_name ? `https://x.com/${post.author.screen_name}/status/${id}` : url.href,
    reads: [...fromPostText, ...fromPhotos],
    isbns: findIsbns(text),
  }
}

// --- In: a link or text; out: what to match ---------------------------------------

/** A single web address, with or without https:// */
export function asUrl(input: string): URL | null {
  const s = input.trim()
  if (!s || /\s/.test(s)) return null
  try {
    // With a scheme it is meant as an address (checkUrl decides if we may open it);
    // without one, only something that looks like a domain
    if (/^[a-z][a-z\d+.-]*:\/\//i.test(s)) return new URL(s)
    const url = new URL(`https://${s}`)
    return /\.[a-z]{2,}$/i.test(url.hostname) ? url : null
  } catch {
    return null
  }
}

export async function fromText(text: string, title: string | null = null): Promise<Source> {
  const csv = goodreadsCsv(text)
  if (csv) return csv
  const clean = text.replace(/\s+\n/g, '\n').trim().slice(0, MAX_TEXT)
  if (clean.length < 3) throw new ImportError({ nl: 'Plak een link of een stukje tekst', en: 'Paste a link or a piece of text' })
  const isbns = findIsbns(clean)
  // Only ISBNs (a list typed or copied from a spreadsheet): nothing for Gemini to read
  const words = clean.replace(/(?:ISBN[-:\s]*)?[\dX][\dX\s-]{8,}[\dX]/gi, ' ').replace(/[^\p{L}]+/gu, '')
  const reads = isbns.length && words.length < 20 ? [] : await readText(clean)
  return { title, reads: dedupeReads(reads), isbns }
}

/**
 * Titles typed one per line, optionally with the author after a dash
 * ("Titel - Schrijver"). No reading needed: each line is
 * looked up as it is. Lines with an ISBN go by the ISBN.
 */
export function fromTitles(text: string): Source {
  const isbns = findIsbns(text)
  const reads: Read[] = []
  for (const raw of text.split(/\r?\n/)) {
    // Bullets and numbering from a copied list
    const line = raw.replace(/^\s*(?:[-*•·–]|\d{1,3}[.)])\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 200)
    if (line.length < 2 || findIsbns(line).length) continue
    const split = line.match(/^(.+?)\s+[-–—|]\s+([^-–—|]+)$/i)
    reads.push(
      split
        ? { title: split[1].replace(/^["“'‘]|["”'’]$/g, '').trim(), author: split[2].trim(), confidence: 0.9 }
        : { title: line.replace(/^["“'‘]|["”'’]$/g, ''), author: '', confidence: 0.9 },
    )
  }
  if (!reads.length && !isbns.length) throw new ImportError({ nl: 'Typ een titel per regel', en: 'Type one title per line' })
  return { title: null, reads: dedupeReads(reads).slice(0, 150), isbns }
}

export async function fromUrl(url: URL): Promise<Source> {
  const special = (await tweet(url)) ?? (await goodreadsShelf(url)) ?? (await openLibraryList(url))
  if (special) return { ...special, url: url.href, reads: dedupeReads(special.reads) }

  const page = await fetchPage(url)
  if (/(^|\.)goodreads\.com$/.test(page.url.hostname) && /sign_in|\/ap\/signin/.test(page.url.pathname)) {
    throw new ImportError(
      { nl: 'Deze Goodreads-pagina is alleen te zien als je bent ingelogd. Exporteer je boeken op Goodreads (My Books → Import and export) en kies het bestand hier.', en: 'This Goodreads page is only visible when you\'re logged in. Export your books on Goodreads (My Books → Import and export) and choose the file here.' },
    )
  }
  const isHtml = /html|xml/i.test(page.type)
  const html = isHtml ? page.body : ''
  const text = isHtml ? readableText(html) : page.body.slice(0, MAX_TEXT)
  const ld = isHtml ? jsonLdBooks(html) : []
  // ISBNs in the text and in links (bol.com/…/9789…, amazon …/dp/…)
  const hrefs = isHtml ? [...html.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]).join('\n') : ''
  const isbns = findIsbns(`${text}\n${hrefs}`)

  // A page that already names its books (a shop, a review) needs no reading
  const reads = ld.length >= 3 || text.length < 40 ? ld : [...ld, ...(await readText(text))]
  if (!reads.length && !isbns.length && text.length < 200) {
    throw new ImportError({ nl: 'Op deze pagina staat bijna geen tekst. Kopieer de tekst van het artikel en plak die hier.', en: 'There\'s hardly any text on this page. Copy the text of the article and paste it here.' })
  }
  return { title: isHtml ? pageTitle(html) : null, url: page.url.href, reads: dedupeReads(reads), isbns }
}
