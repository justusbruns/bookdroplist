import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError } from '@/lib/api'

type Ctx = { params: Promise<{ id: string }> }

// Owner marks a request as handled
export const PATCH = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { id } = await params
  const { client } = await authed()
  const { data, error } = await client
    .from('book_requests')
    .update({ handled_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
  if (error || !data?.length) throw new HttpError(403, 'Niet gelukt')
  return NextResponse.json({ ok: true })
})
