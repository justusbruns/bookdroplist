import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { authed, body, handle, HttpError } from '@/lib/api'
import { apiTokensReady } from '@/lib/apiTokens'

interface TokenRow {
  id: string
  name: string
  token_prefix: string
  created_at: string
  last_used_at: string | null
}

const json = (t: TokenRow) => ({ id: t.id, name: t.name, prefix: t.token_prefix, createdAt: t.created_at, lastUsedAt: t.last_used_at })

// My API tokens (never the tokens themselves: those are shown once)
export const GET = handle(async () => {
  const { client } = await authed()
  const { data, error } = await client
    .from('api_tokens')
    .select('id, name, token_prefix, created_at, last_used_at')
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return NextResponse.json({ ready: apiTokensReady(), tokens: (data as TokenRow[]).map(json) })
})

// A new token, returned in full this once
export const POST = handle(async (request: Request) => {
  // A token cannot make more tokens: only you, logged in, can
  if (/^Bearer\s+lp_/.test((await headers()).get('authorization') ?? '')) {
    throw new HttpError(403, { nl: 'Maak tokens op je profiel op de site', en: 'Make tokens on your profile on the site' })
  }
  const { client } = await authed()
  const { name } = await body(request)
  const { data, error } = await client.rpc('create_api_token', { p_name: typeof name === 'string' ? name : '' })
  if (error) {
    if (error.message.includes('At most 10')) throw new HttpError(400, { nl: 'Je kunt hoogstens 10 tokens hebben. Trek er eerst een in.', en: 'You can have at most 10 tokens. Revoke one first.' })
    throw error
  }
  const created = (data as { id: string; token: string; token_prefix: string }[])[0]
  return NextResponse.json({ id: created.id, token: created.token, prefix: created.token_prefix })
})
