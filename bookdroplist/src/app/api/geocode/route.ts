import { NextRequest, NextResponse } from 'next/server'
import { handle, HttpError } from '@/lib/api'
import { geocode } from '@/lib/geo'

// Postcode or place to coordinates, for "zoek in de buurt van"
export const GET = handle(async (request: NextRequest) => {
  const hit = await geocode((request.nextUrl.searchParams.get('q') ?? '').slice(0, 100))
  if (!hit) throw new HttpError(404, { nl: 'Plaats niet gevonden', en: 'Place not found' })
  return NextResponse.json(hit)
})
