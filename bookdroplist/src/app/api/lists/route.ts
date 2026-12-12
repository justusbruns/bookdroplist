import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError, parseBooks, parseStatus, upsertWorks } from '@/lib/api'
import { newSlug } from '@/lib/lists'

// Create a list from the reviewed checklist
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const body = await request.json()
  const books = parseBooks(body.books)
  if (books.length === 0) throw new HttpError(400, 'Kies minstens één boek')
  const defaultStatus = parseStatus(body.defaultStatus) ?? 'have'
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 120) : 'Mijn boeken'

  const bookIds = [...new Set(await upsertWorks(client, books))]
  if (bookIds.length === 0) throw new HttpError(502, 'De boeken konden niet worden opgeslagen')

  const listId = crypto.randomUUID()
  const slug = newSlug()
  const { error: listError } = await client.from('lists').insert({
    id: listId,
    share_url: slug,
    name: title,
    user_id: session.userId,
    default_status: defaultStatus,
  })
  if (listError) {
    console.error('Create list failed', listError)
    throw new HttpError(500, 'De lijst kon niet worden gemaakt')
  }

  const { error: entryError } = await client.from('list_books').insert(
    bookIds.map((bookId, position) => ({ list_id: listId, book_id: bookId, position, added_by: session.userId })),
  )
  if (entryError) console.error('Adding entries failed', entryError)

  return NextResponse.json({ slug, count: bookIds.length })
})
