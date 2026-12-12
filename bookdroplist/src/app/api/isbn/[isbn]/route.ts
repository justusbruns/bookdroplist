import { NextRequest, NextResponse } from 'next/server'
import { lookupIsbn } from '@/lib/works'
import { normalizeIsbn } from '@/lib/isbn'

// A scanned barcode to a book
export async function GET(_request: NextRequest, { params }: { params: Promise<{ isbn: string }> }) {
  const { isbn: raw } = await params
  const isbn = normalizeIsbn(raw)
  if (!isbn) return NextResponse.json({ error: 'Geen geldig ISBN' }, { status: 400 })
  const work = await lookupIsbn(isbn)
  if (!work) return NextResponse.json({ isbn, work: null }, { headers: { 'Cache-Control': 'public, s-maxage=3600' } })
  return NextResponse.json({ isbn, work }, { headers: { 'Cache-Control': 'public, s-maxage=86400' } })
}
