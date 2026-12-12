import { NextRequest, NextResponse } from 'next/server'
import { handle, HttpError, listAccess } from '@/lib/api'

type Ctx = { params: Promise<{ slug: string; userId: string }> }

/** The owner takes someone off the list's team, or a member leaves. RLS allows only those two. */
export const DELETE = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug, userId: who } = await params
  const { client, session, listId, role } = await listAccess(slug)
  // "me": leave the list
  const userId = who === 'me' ? session.userId : who
  if (role !== 'owner' && userId !== session.userId) throw new HttpError(403, { nl: 'Alleen de eigenaar kan iemand weghalen', en: 'Only the owner can remove someone' })
  const { data, error } = await client.from('list_members').delete().eq('list_id', listId).eq('user_id', userId).select('user_id')
  if (error) throw new HttpError(500, { nl: 'Weghalen lukte niet', en: 'Removing failed' })
  if (!data?.length) throw new HttpError(404, { nl: 'Niet gevonden', en: 'Not found' })
  return NextResponse.json({ ok: true })
})
