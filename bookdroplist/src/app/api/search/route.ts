import { NextRequest, NextResponse } from 'next/server'
import { db, handle } from '@/lib/api'

// Books near a point: lend/sell/give anywhere, any status on public lists
export const GET = handle(async (request: NextRequest) => {
  const sp = request.nextUrl.searchParams
  const q = (sp.get('q') ?? '').trim().slice(0, 100)
  const lat = Number(sp.get('lat'))
  const lng = Number(sp.get('lng'))
  const hasPoint = sp.has('lat') && sp.has('lng') && Number.isFinite(lat) && Number.isFinite(lng)
  // Without a search term: everything near the point (browse the map)
  if (q.length < 2 && !hasPoint) return NextResponse.json({ results: [] })

  const client = await db()
  // Escape LIKE wildcards in the search text
  const safe = (q.length < 2 ? '' : q).replace(/[\\%_]/g, (c) => '\\' + c)
  const { data, error } = await client.rpc('search_nearby', {
    q: safe,
    lat: hasPoint ? lat : null,
    lng: hasPoint ? lng : null,
    max_results: 50,
  })
  if (error) {
    console.error('search_nearby failed', error)
    return NextResponse.json({ results: [] }, { status: 500 })
  }
  return NextResponse.json({ results: data ?? [] })
})
