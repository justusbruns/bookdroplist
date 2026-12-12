import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError } from '@/lib/api'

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
