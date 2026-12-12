import { NextRequest, NextResponse } from 'next/server'
import { authed, body, handle, HttpError } from '@/lib/api'

// Change my display name; empty clears it. RLS and a column grant allow
// nothing else on my users row.
export const PATCH = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const { displayName } = await body(request)
  if (typeof displayName !== 'string') throw new HttpError(400, 'Geen naam')
  const name = displayName.trim().replace(/\s+/g, ' ')
  if (name.length > 60) throw new HttpError(400, 'Hooguit 60 tekens')

  const { error } = await client
    .from('users')
    .update({ display_name: name || null })
    .eq('id', session.userId)
  if (error) throw new HttpError(500, 'Opslaan lukte niet')
  return NextResponse.json({ displayName: name || null })
})
