import 'server-only'
import { fetchJson, withParams } from './http'
import { normalize, sameTitle } from './text'
import { olResolve } from './works'
import { findWikidataWork } from './wikidata'

// What a book is about, for the book sheet. Few books get a description
// when they are added, so it is looked up when someone opens the book:
// Dutch Wikipedia first, then Open Library and Google Books, then English
// Wikipedia. The answer is cached by the CDN, so each book is looked up
// about once a month.

export interface About {
  text: string
  /** Where it comes from, shown and linked below the text */
  source: { name: string; url: string }
}

export interface BookRef {
  title: string
  author: string | null
  olWorkId: string | null
  qid: string | null
}

const MAX = 1200

/** Plain text of at most MAX characters, cut at the end of a sentence */
export function tidy(raw: string): string {
  const text = raw
    .replace(/<[^>]+>/g, ' ')
    // Open Library markdown: "([source][1])", "[1]: https://…", "----------" and what follows
    .replace(/\(\[[^\]]*\]\[\d+\]\)/g, '')
    .replace(/^\s*\[\d+\]:.*$/gm, '')
    .replace(/\n-{3,}[\s\S]*$/, '')
    .replace(/\[([^\]]+)\]\[\d+\]/g, '$1')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (text.length <= MAX) return text
  const cut = text.slice(0, MAX)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('.\n'))
  return end > MAX / 2 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}…`
}

/** Too short to say anything, or a placeholder */
const useful = (text: string | null | undefined): text is string =>
  !!text && text.length >= 60 && !/^(no description|geen beschrijving)/i.test(text)

// --- Wikipedia, through the work's Wikidata sitelinks ---------------------

async function sitelinks(qid: string): Promise<Record<string, string>> {
  const data = await fetchJson<{ entities?: Record<string, { sitelinks?: Record<string, { title: string }> }> }>(
    withParams('https://inventaire.io/api/entities', { action: 'by-uris', uris: `wd:${qid}`, attributes: 'sitelinks' }),
  )
  const links = data?.entities?.[`wd:${qid}`]?.sitelinks ?? {}
  return Object.fromEntries(Object.entries(links).map(([site, l]) => [site, l.title]))
}

type Lang = 'nl' | 'en'

const OTHER_WIKI: Record<Lang, string> = { nl: 'Wikipedia (Engels)', en: 'Wikipedia (Dutch)' }

async function wikipedia(lang: Lang, title: string | undefined, reader: Lang): Promise<About | null> {
  if (!title) return null
  const page = await fetchJson<{ type?: string; extract?: string; content_urls?: { desktop?: { page?: string } } }>(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
  )
  if (!page || page.type === 'disambiguation' || !useful(page.extract)) return null
  return {
    text: tidy(page.extract),
    source: {
      name: lang === reader ? 'Wikipedia' : OTHER_WIKI[reader],
      url: page.content_urls?.desktop?.page ?? `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    },
  }
}

// --- Open Library ---------------------------------------------------------

async function openLibrary(workId: string | null): Promise<About | null> {
  if (!workId || !/^OL\d+W$/.test(workId)) return null
  const work = await fetchJson<{ description?: string | { value?: string } }>(`https://openlibrary.org/works/${workId}.json`)
  const raw = typeof work?.description === 'string' ? work.description : work?.description?.value
  if (!useful(raw)) return null
  const text = tidy(raw)
  return useful(text) ? { text, source: { name: 'Open Library', url: `https://openlibrary.org/works/${workId}` } } : null
}

// --- Google Books (only with our API key) ---------------------------------

interface GoogleAbout {
  id?: string
  volumeInfo?: { title?: string; authors?: string[]; description?: string; language?: string; infoLink?: string }
}

async function googleBooks(book: BookRef, reader: Lang): Promise<{ mine: About | null; other: About | null }> {
  const key = process.env.GOOGLE_BOOKS_API_KEY
  const q = [`intitle:${book.title}`, book.author ? `inauthor:${book.author}` : ''].filter(Boolean).join(' ')
  const data = await fetchJson<{ items?: GoogleAbout[] }>(
    withParams('https://www.googleapis.com/books/v1/volumes', {
      q,
      maxResults: '10',
      printType: 'books',
      fields: 'items(id,volumeInfo(title,authors,description,language,infoLink))',
      ...(key ? { key } : {}),
    }),
  )
  const surname = book.author ? normalize(book.author).split(' ').pop() : undefined
  const hits = (data?.items ?? []).filter((v) => {
    const i = v.volumeInfo
    return (
      i?.title &&
      useful(i.description) &&
      sameTitle(i.title, book.title) &&
      (!surname || !i.authors?.length || i.authors.some((a) => normalize(a).includes(surname)))
    )
  })
  const about = (v?: GoogleAbout): About | null =>
    v?.volumeInfo?.description
      ? {
          text: tidy(v.volumeInfo.description),
          source: { name: 'Google Books', url: v.volumeInfo.infoLink ?? `https://books.google.com/books?id=${v.id}` },
        }
      : null
  return { mine: about(hits.find((v) => v.volumeInfo?.language === reader)), other: about(hits[0]) }
}

/**
 * The best description we can find, in the reader's language first. All
 * sources are asked at once; the first useful answer in order of preference
 * wins. Open Library's descriptions are nearly all English.
 */
export async function findAbout(book: BookRef, reader: Lang = 'nl'): Promise<About | null> {
  const author = book.author ?? undefined
  // Link the book to Wikidata and Open Library when it is not linked yet
  const [wd, ol] = await Promise.all([
    book.qid ? null : findWikidataWork(book.title, author).catch(() => null),
    book.olWorkId ? null : olResolve(book.title, author).catch(() => null),
  ])
  const qid = book.qid ?? wd?.qid ?? null
  const surname = author ? normalize(author).split(' ').pop() : undefined
  // A search hit only counts when it is the same book
  const olId =
    book.olWorkId ??
    wd?.olWorkIds[0] ??
    (ol && sameTitle(ol.title, book.title) && (!surname || normalize(ol.author).includes(surname)) ? ol.workId : null)

  const links = qid ? sitelinks(qid).catch(() => ({}) as Record<string, string>) : Promise.resolve({} as Record<string, string>)
  const [nlwiki, openlib, google, enwiki] = await Promise.all([
    links.then((l) => wikipedia('nl', l.nlwiki, reader)),
    openLibrary(olId),
    googleBooks(book, reader),
    links.then((l) => wikipedia('en', l.enwiki, reader)),
  ])
  return reader === 'en'
    ? (enwiki ?? google.mine ?? openlib ?? google.other ?? nlwiki ?? null)
    : (nlwiki ?? google.mine ?? openlib ?? google.other ?? enwiki ?? null)
}
