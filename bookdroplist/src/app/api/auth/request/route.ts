import { NextRequest, NextResponse } from 'next/server'
import { body, db, handle, HttpError } from '@/lib/api'
import { safeRedirectPath } from '@/lib/redirect'
import { PINNED_SITE, SITE_URL } from '@/lib/brand'
import { supabaseEnv } from '@/lib/env'
import { getLocale } from '@/lib/locale'

// Send a magic link. Rangeur sends it itself (the send-login-link Edge
// Function, through Resend), and an address without an account gets one.
// The site and the command line tool both ask here.
export const POST = handle(async (request: NextRequest) => {
  const { email, redirect, lang } = await body(request)
  if (typeof email !== 'string' || !email.includes('@')) throw new HttpError(400, { nl: 'Vul een geldig e-mailadres in', en: 'Enter a valid email address' })
  const env = supabaseEnv()
  if (!env) throw new HttpError(503, { nl: 'Inloggen is hier niet ingesteld', en: 'Signing in is not set up here' })

  // The link comes back to /api/auth/verify on the site's own domain in
  // production; otherwise on the request's own origin
  const address = email.trim().toLowerCase()
  const site = PINNED_SITE ? SITE_URL : request.nextUrl.origin
  const next = safeRedirectPath(typeof redirect === 'string' ? redirect : null)
  const r = await fetch(`${env.url}/functions/v1/send-login-link`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: env.anonKey },
    body: JSON.stringify({ email: address, site, next, lang: lang === 'en' || lang === 'nl' ? lang : await getLocale() }),
  }).catch(() => null)
  if (r?.ok) return NextResponse.json({ ok: true })

  const error = (await r?.json().catch(() => null))?.error
  // Not set up yet (no Resend key, or no function): Supabase sends the link
  if (error === 'not_configured' || r?.status === 404) {
    // The command line then asks Supabase itself, with its own PKCE verifier
    if (next.startsWith('/cli/')) return NextResponse.json({ error: 'Use Supabase', fallback: 'supabase' }, { status: 409 })
    return supabaseMailer(address, site, next)
  }
  console.error('Sending a magic link failed:', r?.status, error)
  if (error === 'invalid_email') throw new HttpError(400, { nl: 'Vul een geldig e-mailadres in', en: 'Enter a valid email address' })
  if (r?.status === 429) throw new HttpError(429, { nl: 'Even geduld: je kunt zo weer een link aanvragen.', en: 'One moment: you can request another link shortly.' })
  throw new HttpError(500, { nl: 'De link kon niet worden verstuurd', en: 'The link could not be sent' })
})

/** The old way: Supabase's own mailer sends the link */
async function supabaseMailer(email: string, site: string, next: string) {
  const callback = new URL('/api/auth/verify', site)
  callback.searchParams.set('next', next)
  const { error } = await (await db()).auth.signInWithOtp({ email, options: { emailRedirectTo: callback.toString() } })
  if (!error) return NextResponse.json({ ok: true })
  console.error('Error sending magic link:', error)
  if (error.status === 429) throw new HttpError(429, { nl: 'Even geduld: je kunt zo weer een link aanvragen.', en: 'One moment: you can request another link shortly.' })
  throw new HttpError(500, { nl: 'De link kon niet worden verstuurd', en: 'The link could not be sent' })
}
