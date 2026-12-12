import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError } from '@/lib/api'

type Ctx = { params: Promise<{ token: string }> }

/** Join a list with its invite link */
export const POST = handle(async (_request: NextRequest, { params }: Ctx) => {
  const { token } = await params
  const { client } = await authed()
  const { data: slug, error } = await client.rpc('join_list', { p_token: token })
  if (error) {
    console.error('join_list failed', error)
    throw new HttpError(500, 'Meedoen lukte niet')
  }
  if (!slug) throw new HttpError(404, 'Deze uitnodiging werkt niet meer. Vraag om een nieuwe link.')
  return NextResponse.json({ slug })
})
