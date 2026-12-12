import { NextRequest, NextResponse } from 'next/server'
import { addEntries, body, db, editableList, handle, HttpError, parseBooks, touchList, upsertWorks } from '@/lib/api'
import { getList, toEditorEntry } from '@/lib/lists'

type Ctx = { params: Promise<{ slug: string }> }

// Entries of a list, in the shape the editor uses
export const GET = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const list = await getList(await db(), slug, null)
  if (!list) throw new HttpError(404, 'Lijst niet gevonden')
  return NextResponse.json({ entries: list.entries.map(toEditorEntry) })
})

// Add books to a list (search, barcode or another photo)
export const POST = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, session, listId, isOwner } = await editableList(slug, { ownerOnly: false })
  const books = parseBooks((await body(request)).books)
  const result = await addEntries(client, listId, await upsertWorks(client, books), session.userId)
  if (isOwner) await touchList(client, listId)
  return NextResponse.json(result)
})
