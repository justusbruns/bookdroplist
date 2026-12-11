import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError } from '@/lib/api'
import { newSlug } from '@/lib/lists'

const AUTO = {
  have: { title: 'Heb ik', status: 'have' },
  want: { title: 'Gezocht', status: 'want' },
} as const

// "Heb ik" / "Wil ik" on someone else's list: add the book to my own
// automatic list, created on first use. Viewing a list creates a list.
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const body = await request.json()
  const bookId: unknown = body?.bookId
  const kind: 'have' | 'want' | undefined = body?.kind === 'have' || body?.kind === 'want' ? body.kind : undefined
  if (!kind) throw new HttpError(400, 'Onbekende keuze')
  if (typeof bookId !== 'string') throw new HttpError(400, 'Geen boek')

  const { data: book } = await client.from('books').select('id').eq('id', bookId).maybeSingle()
  if (!book) throw new HttpError(404, 'Boek niet gevonden')

  let { data: list } = await client
    .from('lists')
    .select('id, share_url')
    .eq('user_id', session.userId)
    .eq('auto_kind', kind)
    .maybeSingle()

  if (!list) {
    const slug = newSlug()
    const { data: created, error } = await client
      .from('lists')
      .insert({
        share_url: slug,
        name: AUTO[kind].title,
        user_id: session.userId,
        default_status: AUTO[kind].status,
        auto_kind: kind,
      })
      .select('id, share_url')
      .single()
    if (error || !created) {
      console.error('Create auto list failed', error)
      throw new HttpError(500, 'Je lijst kon niet worden gemaakt')
    }
    list = created
  }

  const { data: existing } = await client.from('list_books').select('position').eq('list_id', list.id)
  if (!(await client.from('list_books').select('id').eq('list_id', list.id).eq('book_id', bookId).maybeSingle()).data) {
    const position = Math.max(-1, ...(existing ?? []).map((e) => e.position)) + 1
    const { error } = await client
      .from('list_books')
      .insert({ list_id: list.id, book_id: bookId, position, added_by: session.userId })
    if (error) throw new HttpError(500, 'Toevoegen lukte niet')
  }

  return NextResponse.json({ slug: list.share_url, title: AUTO[kind].title })
})
