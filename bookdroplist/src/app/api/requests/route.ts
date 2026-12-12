import { NextRequest, NextResponse } from 'next/server'
import { authed, body, handle, HttpError } from '@/lib/api'
import { REQUESTABLE, isStatus } from '@/lib/status'

// "Vraag aan": one line to the owner. The owner sees it with the requester's
// email; the owner's own contact details are never shown to the requester.
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const { entryId, message } = await body(request)
  const text = typeof message === 'string' ? message.trim().slice(0, 500) : ''
  if (typeof entryId !== 'string' || !text) throw new HttpError(400, 'Schrijf een korte vraag')

  const { data: entry } = await client
    .from('list_books')
    .select('id, status, list:lists(user_id, default_status)')
    .eq('id', entryId)
    .maybeSingle<{ id: string; status: string | null; list: { user_id: string | null; default_status: string } | null }>()
  if (!entry?.list) throw new HttpError(404, 'Boek niet gevonden')
  if (entry.list.user_id === session.userId) throw new HttpError(400, 'Dit is je eigen boek')
  const status = entry.status ?? entry.list.default_status
  if (!isStatus(status) || !REQUESTABLE.includes(status)) throw new HttpError(400, 'Dit boek is niet te leen, te koop of weg te geven')

  const { error } = await client.from('book_requests').insert({ entry_id: entryId, requester_id: session.userId, message: text })
  if (error) {
    console.error('Request failed', error)
    throw new HttpError(500, 'Versturen lukte niet')
  }
  return NextResponse.json({ ok: true })
})
