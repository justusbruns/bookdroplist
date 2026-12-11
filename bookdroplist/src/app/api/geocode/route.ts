import { NextRequest, NextResponse } from 'next/server'
import { geocode } from '@/lib/geo'

// Postcode or place to coordinates, for "zoek in de buurt van"
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get('q') ?? '').slice(0, 100)
  const hit = await geocode(q)
  if (!hit) return NextResponse.json({ error: 'Plaats niet gevonden' }, { status: 404 })
  return NextResponse.json(hit)
}
