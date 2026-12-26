import { NextRequest, NextResponse } from 'next/server'
import { body as readBody, cleanDescription, db, handle, HttpError, ownList } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getList, readablePath } from '@/lib/lists'
import { siteOrigin } from '@/lib/site'
import { placeName, roundPrivate } from '@/lib/geo'

type Ctx = { params: Promise<{ slug: string }> }

// One list with its books, as anyone with the link sees it (plus the
// invitation link for its owner). For the command line and other programs.
export const GET = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const [client, session] = await Promise.all([db(), getSession()])
  const list = await getList(client, slug, session?.userId ?? null)
  if (!list) throw new HttpError(404, { nl: 'Deze lijst bestaat niet', en: 'This list does not exist' })
  const [readable, origin, invite] = await Promise.all([
    readablePath(client, list),
    siteOrigin(),
    list.isOwner
      ? client.from('list_invites').select('token').eq('list_id', list.id).maybeSingle<{ token: string }>()
      : Promise.resolve({ data: null }),
  ])
  return NextResponse.json({
    slug: list.slug,
    title: list.title,
    description: list.description,
    url: `${origin}${readable ?? `/l/${list.slug}`}`,
    isPublic: list.isPublic,
    tipsWelcome: list.open,
    isOwner: list.isOwner,
    canManage: list.canManage,
    location: list.latitude === null ? null : { kind: list.locationKind, name: list.locationName, lat: list.latitude, lng: list.longitude },
    team: list.team.map((m) => ({ name: m.name, handle: m.handle, isOwner: m.isOwner, ...(list.isOwner ? { userId: m.userId } : {}) })),
    inviteUrl: invite.data ? `${origin}/mee/${invite.data.token}` : null,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
    books: list.entries.map((e) => ({
      entryId: e.id,
      bookId: e.bookId,
      title: e.title,
      author: e.author || null,
      year: e.year,
      publisher: e.publisher,
      coverUrl: e.coverUrl,
      openLibraryWorkId: e.workId,
      note: e.note,
      link: e.link,
      addedAt: e.addedAt,
      addedBy: e.addedBy,
      mine: e.mine,
      source: e.source,
    })),
  })
})

// Title, description, public or not, who may add books, location
export const PATCH = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, listId } = await ownList(slug)
  const body = await readBody(request)
  const update: Record<string, unknown> = {}

  if (typeof body.title === 'string') {
    const t = body.title.trim().slice(0, 120)
    if (!t) throw new HttpError(400, { nl: 'Geef de lijst een naam', en: 'Give the list a name' })
    update.name = t
  }
  if (typeof body.description === 'string' || body.description === null) {
    update.description = cleanDescription(body.description)
  }

  if (typeof body.isPublic === 'boolean') update.is_public = body.isPublic
  // Open: anyone signed in may add books ("tips welkom")
  if (typeof body.openToAll === 'boolean') update.edit_mode = body.openToAll ? 'anyone_with_link' : 'owner'

  if (body.location === null) {
    Object.assign(update, { public_latitude: null, public_longitude: null, location_name: null, city: null })
  } else if (body.location && typeof body.location === 'object') {
    const location = body.location as Record<string, unknown>
    const kind = location.kind === 'public' ? 'public' : 'private'
    let lat = Number(location.lat)
    let lng = Number(location.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new HttpError(400, { nl: 'Ongeldige locatie', en: 'Invalid location' })
    }
    // A home address never leaves the server more precise than ~500 m
    if (kind === 'private') ({ lat, lng } = roundPrivate(lat, lng))
    Object.assign(update, {
      location_kind: kind,
      public_latitude: lat,
      public_longitude: lng,
      location_name: await placeName(lat, lng, kind),
    })
  }

  if (Object.keys(update).length === 0) throw new HttpError(400, { nl: 'Niets om op te slaan', en: 'Nothing to save' })
  update.updated_at = new Date().toISOString()
  const { error } = await client.from('lists').update(update).eq('id', listId)
  if (error) {
    console.error('Update list failed', error)
    throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  }
  return NextResponse.json({ ok: true, locationName: update.location_name ?? null })
})

export const DELETE = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, listId } = await ownList(slug)
  const { error } = await client.from('lists').delete().eq('id', listId)
  if (error) throw new HttpError(500, { nl: 'Verwijderen lukte niet', en: 'Deleting failed' })
  return NextResponse.json({ ok: true })
})
