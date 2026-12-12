import { NextRequest, NextResponse } from 'next/server'
import { authed, body as readBody, handle, HttpError, parseStatus } from '@/lib/api'

type Ctx = { params: Promise<{ id: string }> }

// Per-book status and price. RLS limits this to the owner, or anyone for an
// anyone_with_link list.
export const PATCH = handle(async (request: NextRequest, { params }: Ctx) => {
  const { id } = await params
  const { client } = await authed()
  const body = await readBody(request)
  const update: Record<string, unknown> = {}

  if (body.status === null) update.status = null
  else if (body.status !== undefined) update.status = parseStatus(body.status)

  if (body.price === null || body.price === '') update.price = null
  else if (body.price !== undefined) {
    const price = Number(String(body.price).replace(',', '.'))
    if (!Number.isFinite(price) || price < 0 || price > 10000) throw new HttpError(400, 'Ongeldige prijs')
    update.price = Math.round(price * 100) / 100
  }
  if (Object.keys(update).length === 0) throw new HttpError(400, 'Niets om op te slaan')

  const { data, error } = await client.from('list_books').update(update).eq('id', id).select('id')
  if (error) throw new HttpError(500, 'Opslaan lukte niet')
  if (!data?.length) throw new HttpError(403, 'Je kunt dit boek niet aanpassen')
  return NextResponse.json({ ok: true })
})

export const DELETE = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { id } = await params
  const { client } = await authed()
  const { data, error } = await client.from('list_books').delete().eq('id', id).select('id')
  if (error) throw new HttpError(500, 'Verwijderen lukte niet')
  if (!data?.length) throw new HttpError(403, 'Je kunt dit boek niet verwijderen')
  return NextResponse.json({ ok: true })
})
