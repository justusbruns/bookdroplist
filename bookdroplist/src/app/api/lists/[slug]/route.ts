import { NextRequest, NextResponse } from 'next/server'
import { body as readBody, cleanDescription, handle, HttpError, ownList } from '@/lib/api'
import { placeName, roundPrivate } from '@/lib/geo'

type Ctx = { params: Promise<{ slug: string }> }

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
