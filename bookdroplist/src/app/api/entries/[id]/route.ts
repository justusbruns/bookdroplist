import { NextRequest, NextResponse } from 'next/server'
import { authed, body, handle, HttpError } from '@/lib/api'
import { asUrl, linkTitle } from '@/lib/importer'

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
const LINK_MAX = 500

/** An address someone typed or pasted, with or without https:// */
function parseLink(value: string): URL {
  const url = asUrl(value.trim())
  if (!url || (url.protocol !== 'https:' && url.protocol !== 'http:') || url.href.length > LINK_MAX) {
    throw new HttpError(400, { nl: 'Dit is geen geldige link', en: 'This is not a valid link' })
  }
  return url
}

// A note with a book on a list ("aanrader!"), and/or a link about it (a
// bookshop, a review). RLS lets the owner and members change both.
export const PATCH = handle(async (request: NextRequest, { params }: Ctx) => {
  const { id } = await params
  const { client } = await authed()
  const { note, link, linkTitle: title } = await body(request)
  const update: Record<string, string | null> = {}

  if (note !== undefined) {
    if (typeof note !== 'string' && note !== null) throw new HttpError(400, { nl: 'Geen notitie', en: 'No note' })
    update.note = (note ?? '').replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX) || null
  }
  if (link !== undefined) {
    if (typeof link !== 'string' && link !== null) throw new HttpError(400, { nl: 'Geen link', en: 'No link' })
    const url = link?.trim() ? parseLink(link) : null
    update.link_url = url?.href ?? null
    // The page's own title, unless one was given: shown instead of the bare address
    const given = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim().slice(0, 160) : ''
    update.link_title = url ? given || (await linkTitle(url).catch(() => null))?.slice(0, 160) || null : null
  }
  if (!Object.keys(update).length) throw new HttpError(400, { nl: 'Niets om op te slaan', en: 'Nothing to save' })

  const { data, error } = await client.from('list_books').update(update).eq('id', id).select('id')
  if (error) throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  if (!data?.length) throw new HttpError(403, { nl: 'Je kunt dit boek op deze lijst niet aanpassen', en: 'You cannot change this book on this list' })
  return NextResponse.json({
    ...('note' in update && { note: update.note }),
    ...('link_url' in update && { link: update.link_url ? { url: update.link_url, title: update.link_title } : null }),
  })
})
