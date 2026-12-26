import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { supabaseEnv } from './env'
import { HttpError } from './errors'

/**
 * Personal API tokens ("rg_…", made on the profile page) for the command line
 * and agents. The database knows whose a token is; the server then works with
 * a Supabase session of that user, kept per token, so Row Level Security sees
 * the user exactly as with a cookie. Signing in the first time is done by the
 * Edge Function api-token-session (the service-role key stays in Supabase);
 * after that the token's own session is refreshed.
 */

export const API_TOKEN = /^rg_[0-9a-f]{48}$/

interface TokenRow {
  token_id: string
  user_id: string
  email: string
  refresh_token: string | null
}

// Access tokens per API token, for as long as they last (per server instance)
const sessions = new Map<string, { access: string; userId: string; expiresAt: number }>()

function anonClient() {
  const env = supabaseEnv()
  if (!env) throw new HttpError(500, { nl: 'Database niet geconfigureerd', en: 'Database not configured' })
  return createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
}

/** A new session for the token's user, made by the Edge Function */
async function signIn(token: string): Promise<{ access: string; expiresAt: number; userId: string } | null> {
  const env = supabaseEnv()
  if (!env) return null
  const r = await fetch(`${env.url}/functions/v1/api-token-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: env.anonKey },
    body: JSON.stringify({ token }),
  })
  if (r.status === 401) return null
  const data = await r.json().catch(() => null)
  if (!r.ok || !data?.access_token) throw new Error(`Signing in for an API token failed: HTTP ${r.status}`)
  return { access: data.access_token, expiresAt: data.expires_at ?? Date.now() / 1000 + 3000, userId: data.user_id }
}

// A session being made per API token. One request asks more than once (the
// session check and the database client): those wait for the same sign-in,
// since a second magic link would end the first before it is used
const pending = new Map<string, Promise<string | null>>()

/** The Supabase access token to use for an API token, or null when the token is unknown or revoked */
export async function accessTokenFor(token: string): Promise<string | null> {
  if (!API_TOKEN.test(token)) return null
  const running = pending.get(token)
  if (running) return running
  const work = lookUp(token).finally(() => pending.delete(token))
  pending.set(token, work)
  return work
}

async function lookUp(token: string): Promise<string | null> {
  const client = anonClient()
  // Every request asks the database: a revoked token stops working at once
  const { data, error } = await client.rpc('use_api_token', { p_token: token })
  if (error) throw new Error(`Checking an API token failed: ${error.message}`)
  const row = (data as TokenRow[] | null)?.[0]
  if (!row) return null

  const known = sessions.get(row.token_id)
  if (known && known.userId === row.user_id && known.expiresAt - 60 > Date.now() / 1000) return known.access

  // The token's own session, refreshed; or a new one when it has ended
  if (row.refresh_token) {
    const { data: refreshed } = await client.auth.refreshSession({ refresh_token: row.refresh_token })
    const session = refreshed.session
    if (session && session.user.id === row.user_id) {
      await client.rpc('store_api_token_session', { p_token: token, p_refresh: session.refresh_token })
      sessions.set(row.token_id, { access: session.access_token, userId: row.user_id, expiresAt: session.expires_at ?? Date.now() / 1000 + 3000 })
      return session.access_token
    }
  }
  const fresh = await signIn(token)
  if (!fresh) return null
  if (fresh.userId !== row.user_id) throw new Error('API token session is for another user')
  sessions.set(row.token_id, fresh)
  return fresh.access
}
