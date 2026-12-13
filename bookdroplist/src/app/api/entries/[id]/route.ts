import { NextRequest, NextResponse } from 'next/server'
import { authed, body, handle, HttpError } from '@/lib/api'

type Ctx = { params: Promise<{ id: string }> }

// Take a book off a list. RLS allows its owner and members, and whoever added the book.
export const DELETE = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { id } = await params
  const { client } = await authed()
  const { data, error } = await client.from('list_books').delete().eq('id', id).select('id')
  if (error) throw new HttpError(500, { nl: 'Verwijderen lukte niet', en: 'Deleting failed' })
  if (!data?.length) throw new HttpError(403, { nl: 'Je kunt dit boek niet verwijderen', en: 'You cannot remove this book' })
  return NextResponse.json({ ok: true })
})

const NOTE_MAX = 280

// A note with a book on a list ("aanrader!"). RLS lets the owner and members change it.
export const PATCH = handle(async (request: NextRequest, { params }: Ctx) => {
  const { id } = await params
  const { client } = await authed()
  const { note } = await body(request)
  if (typeof note !== 'string') throw new HttpError(400, { nl: 'Geen notitie', en: 'No note' })
  const clean = note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) || null
  const { data, error } = await client.from('list_books').update({ note: clean }).eq('id', id).select('id')
  if (error) throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  if (!data?.length) throw new HttpError(403, { nl: 'Je kunt deze notitie niet aanpassen', en: 'You cannot change this note' })
  return NextResponse.json({ note: clean })
})
