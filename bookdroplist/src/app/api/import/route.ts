import { NextRequest, NextResponse } from 'next/server'
import { body, handle, HttpError } from '@/lib/api'
import { getSession } from '@/lib/session'
import { asUrl, fromText, fromTitles, fromUrl, ImportError, type Source } from '@/lib/importer'
import { matchRead, unmatched } from '@/lib/recognize'
import { lookupIsbn } from '@/lib/works'
import { mapLimit } from '@/lib/async'
import { sameTitle } from '@/lib/text'
import type { RecognizeEvent, RecognizedBook } from '@/lib/types'

export const maxDuration = 60

// A Goodreads export of a big library runs to a few MB
const MAX_INPUT = 4_000_000
const MAX_READS = 150

/**
 * The link in what was pasted or shared: a bare address, or an address with a
 * few words around it (sharing from a browser sends "Title https://…").
 */
function linkIn(input: string): URL | null {
  const direct = asUrl(input)
  if (direct) return direct
  const urls = input.match(/https?:\/\/\S+/g)
  if (urls?.length !== 1) return null
  const rest = input.replace(urls[0], '').trim()
  return rest.length < 200 ? asUrl(urls[0].replace(/[),.;!?]+$/, '')) : null
}

// A link, pasted text or typed titles in, checklist out: the same stream of JSON lines as a
// photo, after a first line with a name for the list. Books found by ISBN
// arrive already matched; the rest is matched one by one.
export const POST = handle(async (request: NextRequest) => {
  if (!(await getSession())) throw new HttpError(401, { nl: 'Log eerst in', en: 'Log in first' })
  const { input, titles } = await body(request)
  if (typeof input !== 'string' || !input.trim()) throw new HttpError(400, { nl: 'Plak een link of een stukje tekst', en: 'Paste a link or a piece of text' })
  if (input.length > MAX_INPUT) throw new HttpError(400, { nl: 'Dat is te veel tekst. Plak een deel, of de link.', en: 'That is too much text. Paste part of it, or the link.' })

  // Typed titles, one per line: looked up as they are
  const url = titles === true ? null : linkIn(input)
  let source: Source
  try {
    source = titles === true ? fromTitles(input) : url ? await fromUrl(url) : await fromText(input)
  } catch (error) {
    if (error instanceof ImportError) throw new HttpError(422, error.text)
    console.error('Import failed:', error)
    throw new HttpError(502, url ? { nl: 'Deze pagina lezen lukte niet. Plak anders de tekst.', en: 'Reading this page failed. Paste the text instead.' } : { nl: 'Deze tekst lezen lukte niet. Probeer het nog eens.', en: 'Reading this text failed. Please try again.' })
  }

  const batch = crypto.randomUUID().slice(0, 8)
  // Complete books (an export): shown as they are, cover by ISBN
  const known: RecognizedBook[] = (source.known ?? []).map((b, i) => ({
    key: `${batch}-k${i}`,
    workId: null,
    title: b.title,
    author: b.author,
    coverUrl: b.isbn ? `https://covers.openlibrary.org/b/isbn/${b.isbn}-M.jpg?default=false` : null,
    year: b.year,
    isbn: b.isbn,
    readTitle: b.title,
    readAuthor: b.author,
    confidence: 1,
  }))
  const byIsbn = (
    await mapLimit(source.isbns, 8, async (isbn, i): Promise<RecognizedBook | null> => {
      const work = await lookupIsbn(isbn).catch(() => null)
      if (!work) return null
      // An ISBN the text also names as a book is one of its books; one only in a footnote or a
      // shop link elsewhere on the page is shown, not ticked
      const named = !source.reads.length || source.reads.some((r) => sameTitle(work.title, r.title))
      return {
        ...work,
        isbn,
        key: `${batch}-i${i}`,
        readTitle: work.title,
        readAuthor: work.author,
        confidence: named ? 1 : 0.6,
      }
    })
  ).filter((b): b is RecognizedBook => !!b)
  // A book named in the text whose ISBN was also on the page: keep the ISBN one
  const reads = source.reads
    .filter((r) => !byIsbn.some((b) => sameTitle(b.title, r.title)))
    .slice(0, MAX_READS)
    .map((r, i) => ({ r, key: `${batch}-${i}` }))

  if (!known.length && !byIsbn.length && !reads.length) {
    throw new HttpError(422, url ? { nl: 'Op deze pagina vond ik geen boeken.', en: 'I found no books on this page.' } : { nl: 'In deze tekst vond ik geen boeken.', en: 'I found no books in this text.' })
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: RecognizeEvent) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      send({ type: 'source', title: source.title, url: source.url ?? null })
      send({ type: 'read', books: [...known, ...byIsbn, ...reads.map(({ r, key }) => unmatched(r, key))] })
      // Complete books need no match; this marks them done on the checklist
      known.forEach((book) => send({ type: 'match', book }))
      await mapLimit(reads, 8, async ({ r, key }) => {
        try {
          send({ type: 'match', book: await matchRead(r, key) })
        } catch {
          send({ type: 'match', book: { ...unmatched(r, key), confidence: Math.min(r.confidence, 0.5) } })
        }
      })
      controller.close()
    },
  })

  return new NextResponse(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  })
})
