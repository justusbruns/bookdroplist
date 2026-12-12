import { NextRequest, NextResponse } from 'next/server'
import { authed, db, handle, HttpError, parseBooks, upsertWorks } from '@/lib/api'
import { getEntries } from '@/lib/lists'
import { isStatus } from '@/lib/status'

type Ctx = { params: Promise<{ slug: string }> }

// Entries of a list, in the shape the editor uses
export const GET = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const client = await db()
  const { data: list } = await client.from('lists').select('id, default_status').eq('share_url', slug).maybeSingle()
  if (!list) throw new HttpError(404, 'Lijst niet gevonden')
  const entries = await getEntries(client, list.id, isStatus(list.default_status) ? list.default_status : 'have')
  return NextResponse.json({
    entries: entries.map((e) => ({ id: e.id, title: e.title, author: e.author, coverUrl: e.coverUrl, ownStatus: e.ownStatus, price: e.price })),
  })
})

// Add books to a list (search, or another photo). Books already on the list
// are marked as seen again (last_seen_at) instead of added twice.
export const POST = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, session } = await authed()
  const { data: list } = await client
    .from('lists')
    .select('id, user_id, edit_mode')
    .eq('share_url', slug)
    .maybeSingle()
  if (!list) throw new HttpError(404, 'Lijst niet gevonden')
  if (list.user_id !== session.userId && list.edit_mode !== 'anyone_with_link') {
    throw new HttpError(403, 'Alleen de eigenaar kan boeken toevoegen')
  }

  const books = parseBooks((await request.json()).books)
  const saved = await upsertWorks(client, books)
  const bookIds = saved.map((b) => b.bookId)
  const isbnOf = new Map(saved.map((b) => [b.bookId, b.isbn]))

  const { data: existing } = await client.from('list_books').select('book_id, position').eq('list_id', list.id)
  const present = new Set((existing ?? []).map((e) => e.book_id))
  let position = Math.max(-1, ...(existing ?? []).map((e) => e.position)) + 1

  const toAdd = bookIds.filter((id) => !present.has(id))
  const seenAgain = bookIds.filter((id) => present.has(id))

  if (toAdd.length) {
    const { error } = await client.from('list_books').insert(
      toAdd.map((bookId) => ({ list_id: list.id, book_id: bookId, isbn: isbnOf.get(bookId) ?? null, position: position++, added_by: session.userId })),
    )
    if (error) {
      console.error('Add entries failed', error)
      throw new HttpError(500, 'Toevoegen lukte niet')
    }
  }
  if (seenAgain.length) {
    await client
      .from('list_books')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('list_id', list.id)
      .in('book_id', seenAgain)
  }

  if (list.user_id === session.userId) {
    await client.from('lists').update({ updated_at: new Date().toISOString() }).eq('id', list.id)
  }

  return NextResponse.json({ added: toAdd.length, seenAgain: seenAgain.length })
})
