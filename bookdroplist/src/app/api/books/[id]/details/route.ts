import { NextRequest, NextResponse } from 'next/server'
import { db, handle, HttpError } from '@/lib/api'
import { getBookDetails } from '@/lib/details'

// Genre, blurb and publisher for the book sheet, loaded when a book is opened
export const GET = handle(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(400, 'Onbekend boek')
  const details = await getBookDetails(await db(), id)
  if (!details) throw new HttpError(404, 'Boek niet gevonden')
  return NextResponse.json(details, { headers: { 'Cache-Control': 'private, max-age=3600' } })
})
