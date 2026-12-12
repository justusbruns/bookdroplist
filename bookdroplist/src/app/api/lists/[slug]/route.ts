import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError, parseStatus } from '@/lib/api'
import { placeName, roundPrivate } from '@/lib/geo'

type Ctx = { params: Promise<{ slug: string }> }

async function ownList(slug: string) {
  const { client, session } = await authed()
  const { data: list } = await client.from('lists').select('id, user_id').eq('share_url', slug).maybeSingle()
  if (!list) throw new HttpError(404, 'Lijst niet gevonden')
  if (list.user_id !== session.userId) throw new HttpError(403, 'Alleen de eigenaar kan dit aanpassen')
  return { client, list }
}

// Title, description, default status, edit mode, location
export const PATCH = handle(async (request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, list } = await ownList(slug)
  const body = await request.json()
  const update: Record<string, unknown> = {}

  if (typeof body.title === 'string') {
    const t = body.title.trim().slice(0, 120)
    if (!t) throw new HttpError(400, 'Geef de lijst een naam')
    update.name = t
  }
  if (typeof body.description === 'string' || body.description === null) {
    update.description = body.description ? String(body.description).trim().slice(0, 1000) : null
  }
  const status = parseStatus(body.defaultStatus)
  if (status) update.default_status = status
  if (body.editMode !== undefined) {
    if (body.editMode !== 'owner' && body.editMode !== 'anyone_with_link') throw new HttpError(400, 'Onbekende bewerkmodus')
    update.edit_mode = body.editMode
  }

  if (body.location === null) {
    Object.assign(update, { public_latitude: null, public_longitude: null, location_name: null, city: null })
  } else if (body.location && typeof body.location === 'object') {
    const kind = body.location.kind === 'public' ? 'public' : 'private'
    let lat = Number(body.location.lat)
    let lng = Number(body.location.lng)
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
  const { error } = await client.from('lists').update(update).eq('id', list.id)
  if (error) {
    console.error('Update list failed', error)
    throw new HttpError(500, 'Opslaan lukte niet')
  }
  return NextResponse.json({ ok: true, locationName: update.location_name ?? null })
})

export const DELETE = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, list } = await ownList(slug)
  const { error } = await client.from('lists').delete().eq('id', list.id)
  if (error) throw new HttpError(500, 'Verwijderen lukte niet')
  return NextResponse.json({ ok: true })
})
