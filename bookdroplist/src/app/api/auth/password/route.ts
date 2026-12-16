import { createHash } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { body, handle, HttpError } from '@/lib/api'
import { createSupabaseServerClient } from '@/lib/supabase'

const wrong = { nl: 'E-mailadres of wachtwoord klopt niet', en: 'Email address or password is incorrect' }

// Sign in with email and password, for someone who set a password in their
// profile. At most 10 tries per address per 15 minutes (count_password_attempt).
export const POST = handle(async (request: NextRequest) => {
  const { email, password } = await body(request)
  if (typeof email !== 'string' || !email.includes('@') || typeof password !== 'string' || !password) throw new HttpError(400, wrong)
  const address = email.trim().toLowerCase()
  const supabase = await createSupabaseServerClient()
  if (!supabase) throw new HttpError(503, { nl: 'Inloggen is hier niet ingesteld', en: 'Signing in is not set up here' })

  const hash = createHash('sha256').update(address).digest('hex')
  const { data: allowed, error: countError } = await supabase.rpc('count_password_attempt', { p_email_hash: hash })
  if (countError) {
    console.error('Counting a password attempt failed', countError)
    throw new HttpError(500, { nl: 'Inloggen lukte niet', en: 'Signing in failed' })
  }
  if (!allowed) throw new HttpError(429, { nl: 'Te vaak geprobeerd. Wacht een kwartier, of log in met een link.', en: 'Too many tries. Wait a quarter of an hour, or log in with a link.' })

  const { error } = await supabase.auth.signInWithPassword({ email: address, password: password.slice(0, 200) })
  if (error) {
    if (error.code !== 'invalid_credentials') console.error('Password sign-in failed', error.code, error.message)
    if (error.code === 'email_not_confirmed') throw new HttpError(403, { nl: 'Log eerst een keer in met een link', en: 'Log in with a link once first' })
    throw new HttpError(401, wrong)
  }
  return NextResponse.json({ ok: true })
})
