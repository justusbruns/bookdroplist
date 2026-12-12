import { NextRequest, NextResponse } from 'next/server'
import { addEntries, body, handle, HttpError, listAccess, parseBooks, upsertWorks } from '@/lib/api'

type Ctx = { params: Promise<{ slug: string }> }

// Add books to a list (camera, link, plus tile): its owner and members, or anyone when it is open
export const POST = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, session, listId, canAdd } = await listAccess(slug)
  if (!canAdd) throw new HttpError(403, { nl: 'Je kunt geen boeken aan deze lijst toevoegen', en: 'You cannot add books to this list' })
  const books = parseBooks((await body(request)).books)
  // The database trigger on list_books marks the list as just changed
  const result = await addEntries(client, listId, await upsertWorks(client, books), session.userId)
  return NextResponse.json(result)
})
