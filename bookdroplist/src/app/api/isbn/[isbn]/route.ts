import { NextRequest, NextResponse } from 'next/server'
import { handle, HttpError } from '@/lib/api'
import { lookupIsbn } from '@/lib/works'
import { normalizeIsbn } from '@/lib/isbn'

// A scanned barcode to a book. Unknown ISBNs are cached for less long: they
// may still turn up in Open Library.
export const GET = handle(async (_request: NextRequest, { params }: { params: Promise<{ isbn: string }> }) => {
  const isbn = normalizeIsbn((await params).isbn)
  if (!isbn) throw new HttpError(400, { nl: 'Geen geldig ISBN', en: 'Not a valid ISBN' })
  const work = await lookupIsbn(isbn)
  return NextResponse.json(
    { isbn, work },
    { headers: { 'Cache-Control': `public, s-maxage=${work ? 86400 : 3600}` } },
  )
})
