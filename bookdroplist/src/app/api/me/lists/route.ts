import { NextResponse, type NextRequest } from 'next/server'
import { authed, handle } from '@/lib/api'
import { getMyLists } from '@/lib/lists'

const UUID = /^[0-9a-f-]{36}$/i

// The lists I can put a book on: my own and those I keep with others. With
// ?book=, each says whether that book (or another edition of it) is on it.
export const GET = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const lists = await getMyLists(client, session.userId)
  const book = request.nextUrl.searchParams.get('book')
  const has = new Set<string>()

  if (book && UUID.test(book) && lists.length) {
    const { data: row } = await client.from('books').select('openlibrary_work_id').eq('id', book).maybeSingle<{ openlibrary_work_id: string | null }>()
    const work = row?.openlibrary_work_id && /^[A-Za-z0-9_-]+$/.test(row.openlibrary_work_id) ? row.openlibrary_work_id : null
    let query = client
      .from('list_books')
      .select('list_id, books!inner(id, openlibrary_work_id)')
      .in('list_id', lists.map((l) => l.id))
    query = work ? query.or(`id.eq.${book},openlibrary_work_id.eq.${work}`, { referencedTable: 'books' }) : query.eq('book_id', book)
    const { data } = await query.returns<{ list_id: string }[]>()
    for (const r of data ?? []) has.add(r.list_id)
  }

  return NextResponse.json({
    lists: lists.map((l) => ({ slug: l.slug, title: l.title, bookCount: l.bookCount, ...(book ? { has: has.has(l.id) } : {}) })),
  })
})
