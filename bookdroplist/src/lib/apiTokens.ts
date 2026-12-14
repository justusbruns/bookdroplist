import 'server-only'
import { createClient, type Session } from '@supabase/supabase-js'
import { supabaseEnv } from './env'
import { HttpError } from './errors'

/**
 * Personal API tokens ("lp_…", made on the profile page) for the command line
 * and agents. The database knows whose a token is; the server then works with
 * a Supabase session of that user, kept per token, so Row Level Security sees
 * the user exactly as with a cookie. Only signing in the first time needs the
 * service-role key: after that the token's own session is refreshed.
 */

export const API_TOKEN = /^lp_[0-9a-f]{48}$/

interface TokenRow {
  token_id: string
  user_id: string
  email: string
  refresh_token: string | null
}

// Access tokens per API token, for as long as they last (per server instance)
const sessions = new Map<string, { access: string; userId: string; expiresAt: number }>()

const NOT_READY = () => new HttpError(503, {
  nl: 'API-tokens werken nog niet op deze server. Log in met: leesplank login <email>',
  en: 'API tokens do not work on this server yet. Log in with: leesplank login <email>',
})

function anonClient() {
  const env = supabaseEnv()
  if (!env) throw NOT_READY()
  return createClient(env.url, env.anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
}

export function apiTokensReady(): boolean {
  return !!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() && !!supabaseEnv()
}

/** Sign in as the token's user, without an email: a magic link made and used by the server */
async function signIn(email: string): Promise<Session> {
  const env = supabaseEnv()
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!env || !key) throw NOT_READY()
  const admin = createClient(env.url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  const hash = data?.properties?.hashed_token
  if (error || !hash) throw new Error(`Signing in for an API token failed: ${error?.message ?? 'no link'}`)
  const { data: verified, error: verifyError } = await anonClient().auth.verifyOtp({ type: 'magiclink', token_hash: hash })
  if (verifyError || !verified.session) throw new Error(`Signing in for an API token failed: ${verifyError?.message ?? 'no session'}`)
  return verified.session
}

/** The Supabase access token to use for an API token, or null when the token is unknown or revoked */
export async function accessTokenFor(token: string): Promise<string | null> {
  if (!API_TOKEN.test(token)) return null
  const client = anonClient()
  // Every request asks the database: a revoked token stops working at once
  const { data, error } = await client.rpc('use_api_token', { p_token: token })
  if (error) throw new Error(`Checking an API token failed: ${error.message}`)
  const row = (data as TokenRow[] | null)?.[0]
  if (!row) return null

  const known = sessions.get(row.token_id)
  if (known && known.userId === row.user_id && known.expiresAt - 60 > Date.now() / 1000) return known.access

  let session: Session | null = null
  if (row.refresh_token) {
    const { data: refreshed } = await client.auth.refreshSession({ refresh_token: row.refresh_token })
    session = refreshed.session
  }
  session ??= await signIn(row.email)
  if (session.user.id !== row.user_id) throw new Error('API token session is for another user')

  await client.rpc('store_api_token_session', { p_token: token, p_refresh: session.refresh_token })
  sessions.set(row.token_id, {
    access: session.access_token,
    userId: row.user_id,
    expiresAt: session.expires_at ?? Date.now() / 1000 + 3000,
  })
  return session.access_token
}
