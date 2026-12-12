import { NextRequest, NextResponse } from 'next/server'
import { handle, HttpError, ownList } from '@/lib/api'

type Ctx = { params: Promise<{ slug: string }> }

/** A new invite link for the list; the old one stops working */
export const POST = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, listId } = await ownList(slug)
  const token = crypto.randomUUID().replaceAll('-', '')
  const { error } = await client.from('list_invites').upsert({ list_id: listId, token, created_at: new Date().toISOString() })
  if (error) {
    console.error('Invite failed', error)
    throw new HttpError(500, { nl: 'De uitnodigingslink kon niet worden gemaakt', en: 'The invitation link could not be created' })
  }
  return NextResponse.json({ token })
})

/** No invite link any more: nobody new can join, members stay */
export const DELETE = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { slug } = await params
  const { client, listId } = await ownList(slug)
  const { error } = await client.from('list_invites').delete().eq('list_id', listId)
  if (error) throw new HttpError(500, { nl: 'Uitzetten lukte niet', en: 'Turning it off failed' })
  return NextResponse.json({ ok: true })
})
