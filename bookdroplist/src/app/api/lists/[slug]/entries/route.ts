import { NextRequest, NextResponse } from 'next/server'
import { addEntries, body, handle, ownList, parseBooks, touchList, upsertWorks } from '@/lib/api'

type Ctx = { params: Promise<{ slug: string }> }

// Add books to a list (camera, plus tile)
export const POST = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, session, listId } = await ownList(slug)
  const books = parseBooks((await body(request)).books)
  const result = await addEntries(client, listId, await upsertWorks(client, books), session.userId)
  await touchList(client, listId)
  return NextResponse.json(result)
})
