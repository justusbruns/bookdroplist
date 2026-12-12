import { NextRequest, NextResponse } from 'next/server'
import { addEntries, authed, body, createList, handle, HttpError, parseBooks, parseStatus, upsertWorks } from '@/lib/api'

// Create a list from the reviewed checklist
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const data = await body(request)
  const books = parseBooks(data.books)
  if (!books.length) throw new HttpError(400, 'Kies minstens één boek')
  const name = typeof data.title === 'string' ? data.title.trim().slice(0, 120) : ''

  const saved = await upsertWorks(client, books)
  if (!saved.length) throw new HttpError(502, 'De boeken konden niet worden opgeslagen')

  const list = await createList(client, {
    userId: session.userId,
    name: name || 'Mijn boeken',
    defaultStatus: parseStatus(data.defaultStatus) ?? 'have',
  })
  await addEntries(client, list.id, saved, session.userId)
  return NextResponse.json({ slug: list.slug, count: saved.length })
})
