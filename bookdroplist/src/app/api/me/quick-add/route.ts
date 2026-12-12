import { NextRequest, NextResponse } from 'next/server'
import { addEntries, authed, body, createList, handle, HttpError } from '@/lib/api'
import { STATUS_LABEL } from '@/lib/status'

// "Heb ik" / "Wil ik" on someone else's list: add the book to my own
// automatic list ("Heb ik" or "Gezocht"), created on first use
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const { bookId, kind } = await body(request)
  if (kind !== 'have' && kind !== 'want') throw new HttpError(400, 'Onbekende keuze')
  if (typeof bookId !== 'string') throw new HttpError(400, 'Geen boek')

  const { data: book } = await client.from('books').select('id').eq('id', bookId).maybeSingle()
  if (!book) throw new HttpError(404, 'Boek niet gevonden')

  const { data: existing } = await client
    .from('lists')
    .select('id, share_url')
    .eq('user_id', session.userId)
    .eq('auto_kind', kind)
    .maybeSingle<{ id: string; share_url: string }>()
  const list = existing
    ? { id: existing.id, slug: existing.share_url }
    : await createList(client, { userId: session.userId, name: STATUS_LABEL[kind], defaultStatus: kind, autoKind: kind })

  await addEntries(client, list.id, [{ bookId, isbn: null }], session.userId)
  return NextResponse.json({ slug: list.slug, title: STATUS_LABEL[kind] })
})
