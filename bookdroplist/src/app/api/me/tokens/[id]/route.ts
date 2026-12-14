import { NextResponse } from 'next/server'
import { authed, handle, HttpError } from '@/lib/api'

// Revoke one of my tokens: agents using it stop working at once
export const DELETE = handle(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, { nl: 'Niet gevonden', en: 'Not found' })
  const { client } = await authed()
  const { data, error } = await client.rpc('revoke_api_token', { p_id: id })
  if (error) throw error
  if (!data) throw new HttpError(404, { nl: 'Niet gevonden', en: 'Not found' })
  return NextResponse.json({ ok: true })
})
