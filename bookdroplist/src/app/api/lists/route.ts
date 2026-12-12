import { NextRequest, NextResponse } from 'next/server'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'
import { addEntries, authed, body, cleanDescription, createList, handle, HttpError, parseBooks, upsertWorks } from '@/lib/api'

const m = messages({ defaultName: 'Mijn boeken' }, { defaultName: 'My books' })

// Create a list from the reviewed checklist
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const data = await body(request)
  const books = parseBooks(data.books)
  if (!books.length) throw new HttpError(400, { nl: 'Kies minstens één boek', en: 'Choose at least one book' })
  const name = typeof data.title === 'string' ? data.title.trim().slice(0, 120) : ''

  const saved = await upsertWorks(client, books)
  if (!saved.length) throw new HttpError(502, { nl: 'De boeken konden niet worden opgeslagen', en: 'The books could not be saved' })

  const list = await createList(client, {
    userId: session.userId,
    name: name || (await getT(m)).defaultName,
    description: cleanDescription(data.description),
  })
  await addEntries(client, list.id, saved, session.userId)
  return NextResponse.json({ slug: list.slug, count: saved.length })
})
