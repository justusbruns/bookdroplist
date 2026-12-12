import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchJson } from './http'
import { workFacts } from './wikidata'
import { resolveWork } from './works'
import { normalize } from './text'
import type { BookDetails } from './types'

// More about a book when someone opens it: genre, a short blurb, publisher.
// Fetched on demand from Wikidata, Wikipedia and Open Library and cached by
// Next's data cache; nothing extra is stored in the database.

const BLURB_MAX = 600

/** Plain text from Markdown-ish descriptions: links to their text, no emphasis marks */
function plain(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Cut at a sentence end before max characters */
function trimText(text: string, max = BLURB_MAX): string {
  const t = plain(text)
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '))
  return end > max / 2 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…'
}

async function wikipediaSummary(lang: 'nl' | 'en', title: string) {
  const data = await fetchJson<{ extract?: string; type?: string; content_urls?: { desktop?: { page?: string } } }>(
    `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`,
  )
  if (!data?.extract || data.type === 'disambiguation') return null
  return { text: trimText(data.extract), url: data.content_urls?.desktop?.page ?? null }
}

// Library housekeeping and over-broad tags, not what the book is about
const NOISE =
  /^(accessible book|protected daisy|in library|large type books|lending library|open library|overdrive|fiction|nonfiction|literature|novels?|roman|adult|translations?|nyt:.*)$|[,:=]|\b(general|staff picks|reading level|award|bestseller|translation|juvenile|young adults?|audience|ficci[oó]n|fiktion|romans)\b/i

async function openLibraryWork(workId: string, title: string) {
  const work = await fetchJson<{ description?: string | { value?: string }; subjects?: string[] }>(
    `https://openlibrary.org/works/${workId}.json`,
  )
  if (!work) return null
  const description = typeof work.description === 'string' ? work.description : work.description?.value
  const subjects = [...new Set((work.subjects ?? []).map((s) => s.trim()))]
    .filter((s) => s.length > 2 && s.length <= 30 && !NOISE.test(s) && normalize(s) !== normalize(title))
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .slice(0, 5)
  return {
    // Open Library descriptions often end in source notes and links
    description: description ? trimText(description.split(/\n\s*(-{3,}|\(\[source\]|\[source\])/)[0]) : null,
    subjects,
  }
}

interface BookRow {
  title: string
  author: string | null
  description: string | null
  publisher: string | null
  openlibrary_work_id: string | null
  wikidata_qid: string | null
}

export async function getBookDetails(db: SupabaseClient, bookId: string): Promise<BookDetails | null> {
  const { data: book } = await db
    .from('books')
    .select('title, author, description, publisher, openlibrary_work_id, wikidata_qid')
    .eq('id', bookId)
    .maybeSingle<BookRow>()
  if (!book) return null

  const facts = book.wikidata_qid ? await workFacts(book.wikidata_qid) : null
  const workId =
    book.openlibrary_work_id ??
    facts?.olWorkIds[0] ??
    (await resolveWork(book.title, book.author ?? undefined))?.workId ??
    null

  const [nlWiki, ol, enWiki] = await Promise.all([
    facts?.wikipedia.nl ? wikipediaSummary('nl', facts.wikipedia.nl) : null,
    workId ? openLibraryWork(workId, book.title) : null,
    facts?.wikipedia.en && !facts.wikipedia.nl ? wikipediaSummary('en', facts.wikipedia.en) : null,
  ])

  // Dutch first, then what was saved with the book, then Open Library, then English Wikipedia
  const blurb = nlWiki
    ? { text: nlWiki.text, source: 'Wikipedia', url: nlWiki.url }
    : book.description
      ? { text: trimText(book.description), source: null, url: null }
      : ol?.description
        ? { text: ol.description, source: 'Open Library', url: `https://openlibrary.org/works/${workId}` }
        : enWiki
          ? { text: enWiki.text, source: 'Wikipedia (Engels)', url: enWiki.url }
          : null

  return {
    blurb,
    genres: facts?.genres ?? [],
    // Subjects are English and noisier: only when Wikidata has no genre
    subjects: facts?.genres.length ? [] : (ol?.subjects ?? []),
    publisher: book.publisher && !/^unknown/i.test(book.publisher) ? book.publisher : null,
    openLibraryUrl: workId ? `https://openlibrary.org/works/${workId}` : null,
  }
}
