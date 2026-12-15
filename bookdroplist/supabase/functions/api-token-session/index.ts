// Signs in as the user of a personal API token ("rg_…", or "lp_…" from before the rename) and keeps that
// session's refresh token with the token. The app calls this the first time a
// token is used (or when its session has ended); after that it refreshes the
// token's own session. The service-role key stays here, inside Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2'

const API_TOKEN = /^(rg|lp)_[0-9a-f]{48}$/

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const { token } = await req.json().catch(() => ({}))
  if (typeof token !== 'string' || !API_TOKEN.test(token)) return json({ error: 'Invalid token' }, 401)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Whose token is it? Unknown or revoked tokens get nothing
  const { data: rows, error } = await admin.rpc('use_api_token', { p_token: token })
  if (error) return json({ error: 'Lookup failed' }, 500)
  const row = rows?.[0]
  if (!row) return json({ error: 'Invalid token' }, 401)

  // A magic link made and used here: a session of that user, without an email
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email: row.email })
  const hash = link?.properties?.hashed_token
  if (linkError || !hash) return json({ error: 'Sign-in failed' }, 500)
  const { data: verified, error: verifyError } = await admin.auth.verifyOtp({ type: 'magiclink', token_hash: hash })
  const session = verified?.session
  if (verifyError || !session || session.user.id !== row.user_id) return json({ error: 'Sign-in failed' }, 500)

  await admin.rpc('store_api_token_session', { p_token: token, p_refresh: session.refresh_token })
  return json({ access_token: session.access_token, expires_at: session.expires_at, user_id: row.user_id })
})
