import { NextRequest, NextResponse } from 'next/server'
import { body as readBody, handle, HttpError, ownList, parseSource } from '@/lib/api'
import { placeName, roundPrivate } from '@/lib/geo'

type Ctx = { params: Promise<{ slug: string }> }

// Title, description, public or not, location, source
export const PATCH = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, listId } = await ownList(slug)
  const body = await readBody(request)
  const update: Record<string, unknown> = {}

  if (typeof body.title === 'string') {
    const t = body.title.trim().slice(0, 120)
    if (!t) throw new HttpError(400, 'Geef de lijst een naam')
    update.name = t
  }
  if (typeof body.description === 'string' || body.description === null) {
    update.description = body.description ? String(body.description).trim().slice(0, 1000) : null
  }

  if (typeof body.isPublic === 'boolean') update.is_public = body.isPublic

  // The source can be changed or removed; a new address drops the old page title
  if (body.sourceUrl === null || body.sourceUrl === '') {
    Object.assign(update, { source_url: null, source_title: null })
  } else if (typeof body.sourceUrl === 'string') {
    const source = parseSource({ url: body.sourceUrl.trim(), title: body.sourceTitle })
    if (!source) throw new HttpError(400, 'De bron moet een webadres zijn (https://…)')
    Object.assign(update, { source_url: source.url, source_title: source.title })
  }

  if (body.location === null) {
    Object.assign(update, { public_latitude: null, public_longitude: null, location_name: null, city: null })
  } else if (body.location && typeof body.location === 'object') {
    const location = body.location as Record<string, unknown>
    const kind = location.kind === 'public' ? 'public' : 'private'
    let lat = Number(location.lat)
    let lng = Number(location.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new HttpError(400, 'Ongeldige locatie')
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

  if (Object.keys(update).length === 0) throw new HttpError(400, 'Niets om op te slaan')
  update.updated_at = new Date().toISOString()
  const { error } = await client.from('lists').update(update).eq('id', listId)
  if (error) {
    console.error('Update list failed', error)
    throw new HttpError(500, 'Opslaan lukte niet')
  }
  return NextResponse.json({ ok: true, locationName: update.location_name ?? null })
})

export const DELETE = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, listId } = await ownList(slug)
  const { error } = await client.from('lists').delete().eq('id', listId)
  if (error) throw new HttpError(500, 'Verwijderen lukte niet')
  return NextResponse.json({ ok: true })
})
