import { NextRequest, NextResponse } from 'next/server'
import { authed, body, handle, HttpError } from '@/lib/api'
import { checkHandle } from '@/lib/handle'

// Change my display name and/or the handle of my public page (leesplank/<handle>);
// empty clears either. RLS and column grants allow nothing else on my users row.
export const PATCH = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const { displayName, handle: rawHandle } = await body(request)
  const update: Record<string, string | null> = {}

  if (displayName !== undefined) {
    if (typeof displayName !== 'string') throw new HttpError(400, { nl: 'Geen naam', en: 'No name' })
    const name = displayName.trim().replace(/\s+/g, ' ')
    if (name.length > 60) throw new HttpError(400, { nl: 'Hooguit 60 tekens', en: 'At most 60 characters' })
    update.display_name = name || null
  }
  if (rawHandle !== undefined) {
    if (typeof rawHandle !== 'string') throw new HttpError(400, { nl: 'Geen adres', en: 'No address' })
    const h = rawHandle.trim().toLowerCase()
    if (h) {
      const problem = checkHandle(h)
      if (problem) throw new HttpError(400, problem)
    }
    update.handle = h || null
  }
  if (!Object.keys(update).length) throw new HttpError(400, { nl: 'Niets om op te slaan', en: 'Nothing to save' })

  const { error } = await client.from('users').update(update).eq('id', session.userId)
  if (error?.code === '23505') throw new HttpError(409, { nl: 'Dit adres is al bezet', en: 'This address is already taken' })
  if (error) throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  return NextResponse.json({ displayName: update.display_name, handle: update.handle })
})
