import { NextRequest, NextResponse } from 'next/server'
import { body, handle, HttpError, listAccess } from '@/lib/api'
import { mapLimit } from '@/lib/async'

type Ctx = { params: Promise<{ slug: string }> }

// A new order for the books on a list, as entry ids: its owner and members
export const PUT = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, listId, role } = await listAccess(slug)
  if (role === 'guest') throw new HttpError(403, { nl: 'Alleen wie de lijst beheert kan de volgorde aanpassen', en: 'Only those who keep the list can change the order' })
  const { ids } = await body(request)
  if (!Array.isArray(ids) || ids.length > 500 || !ids.every((id) => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id))) {
    throw new HttpError(400, { nl: 'Ongeldige volgorde', en: 'Invalid order' })
  }
  const { data: rows } = await client.from('list_books').select('id, position').eq('list_id', listId)
  const current = new Map((rows ?? []).map((r) => [r.id as string, r.position as number]))
  // Only what moved is written
  const changes = (ids as string[]).flatMap((id, position) => (current.has(id) && current.get(id) !== position ? [{ id, position }] : []))
  const failed = (
    await mapLimit(changes, 8, async ({ id, position }) => {
      const { error } = await client.from('list_books').update({ position }).eq('id', id).eq('list_id', listId)
      return error
    })
  ).filter(Boolean)
  if (failed.length) throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  return NextResponse.json({ ok: true })
})
