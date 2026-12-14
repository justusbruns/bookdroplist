import { NextResponse } from 'next/server'
import { db, handle, HttpError } from '@/lib/api'
import { checkHandle } from '@/lib/handle'
import { getMyLists, publicNames, summaryJson } from '@/lib/lists'
import { siteOrigin } from '@/lib/site'

// Someone's public page: their name and the lists they made public
export const GET = handle(async (_request: Request, { params }: { params: Promise<{ handle: string }> }) => {
  const h = decodeURIComponent((await params).handle).toLowerCase()
  const notFound = new HttpError(404, { nl: 'Deze pagina bestaat niet', en: 'This page does not exist' })
  if (checkHandle(h)) throw notFound
  const client = await db()
  const { data: profile } = await client.rpc('public_profile', { p_handle: h }).maybeSingle<{ id: string; handle: string; display_name: string | null }>()
  if (!profile) throw notFound
  const [lists, names, origin] = await Promise.all([getMyLists(client, profile.id, { publicOnly: true }), publicNames(client, profile.id), siteOrigin()])
  return NextResponse.json({
    handle: profile.handle,
    displayName: profile.display_name,
    url: `${origin}/${profile.handle}`,
    lists: lists.map((l) => {
      const name = names.get(l.slug)
      return { ...summaryJson(l), url: name ? `${origin}/${profile.handle}/${name}` : `${origin}/l/${l.slug}` }
    }),
  })
})
