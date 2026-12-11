import { NextRequest, NextResponse } from 'next/server'
import { searchWorks } from '@/lib/works'

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q') ?? ''
  const works = await searchWorks(q)
  return NextResponse.json({ works })
}
