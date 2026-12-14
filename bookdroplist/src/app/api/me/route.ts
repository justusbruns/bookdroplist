import { NextResponse } from 'next/server'
import { authed, ensureHandle, handle } from '@/lib/api'
import { getMyLists, summaryJson } from '@/lib/lists'
import { siteOrigin } from '@/lib/site'

// Who I am, my public page and my lists (my own and those I keep with others)
export const GET = handle(async () => {
  const { client, session } = await authed()
  const [{ data: me }, lists, ensured, origin] = await Promise.all([
    client.from('users').select('display_name, handle').eq('id', session.userId).maybeSingle<{ display_name: string | null; handle: string | null }>(),
    getMyLists(client, session.userId),
    ensureHandle(client, session.userId, session.email),
    siteOrigin(),
  ])
  const h = me?.handle ?? ensured
  return NextResponse.json({
    userId: session.userId,
    email: session.email,
    displayName: me?.display_name ?? null,
    handle: h,
    profileUrl: h ? `${origin}/${h}` : null,
    lists: lists.map(summaryJson),
  })
})
