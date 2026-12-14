import { NextRequest, NextResponse } from 'next/server'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'
import { addEntries, authed, body, cleanDescription, createList, db, handle, HttpError, parseBooks, savedBooks, upsertWorks } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getPublicLists, summaryJson } from '@/lib/lists'

const m = messages({ defaultName: 'Mijn boeken' }, { defaultName: 'My books' })

// Ontdekken: public lists, recently changed first; ?q= filters on name and description
export const GET = handle(async (request: NextRequest) => {
  const [client, session] = await Promise.all([db(), getSession()])
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().toLowerCase()
  const lists = await getPublicLists(client, session?.userId ?? null, 200)
  const hits = q ? lists.filter((l) => `${l.title} ${l.description ?? ''}`.toLowerCase().includes(q)) : lists
  return NextResponse.json({ lists: hits.map(summaryJson) })
})

// Create a list from the reviewed checklist
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const data = await body(request)
  const name = typeof data.title === 'string' ? data.title.trim().slice(0, 120) : ''
  // Books already saved (a book from another list) by id, else new ones by title
  // An empty list on purpose (the command line): books come later
  const empty = data.empty === true && !data.bookIds && !data.books
  let saved: Awaited<ReturnType<typeof savedBooks>> = []
  if (data.bookIds) saved = await savedBooks(client, data.bookIds)
  else if (!empty) {
    const books = parseBooks(data.books)
    if (!books.length) throw new HttpError(400, { nl: 'Kies minstens één boek', en: 'Choose at least one book' })
    saved = await upsertWorks(client, books)
  }
  if (!saved.length && !empty) throw new HttpError(502, { nl: 'De boeken konden niet worden opgeslagen', en: 'The books could not be saved' })

  const list = await createList(client, {
    userId: session.userId,
    name: name || (await getT(m)).defaultName,
    description: cleanDescription(data.description),
  })
  if (saved.length) await addEntries(client, list.id, saved, session.userId)
  return NextResponse.json({ slug: list.slug, count: saved.length })
})
