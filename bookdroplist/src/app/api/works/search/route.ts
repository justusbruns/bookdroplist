import { NextRequest, NextResponse } from 'next/server'
import { handle } from '@/lib/api'
import { searchWorks } from '@/lib/works'

// Open Library search for the "Mist er een boek?" box
export const GET = handle(async (request: NextRequest) => {
  const works = await searchWorks((request.nextUrl.searchParams.get('q') ?? '').slice(0, 200))
  return NextResponse.json({ works })
})
