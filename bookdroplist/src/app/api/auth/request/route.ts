import { NextRequest, NextResponse } from 'next/server'
import { body, db, handle, HttpError } from '@/lib/api'
import { safeRedirectPath } from '@/lib/redirect'
import { PINNED_SITE, SITE_URL } from '@/lib/brand'

// Send a magic link. Supabase Auth sends the email and enforces its own rate limits.
export const POST = handle(async (request: NextRequest) => {
  const { email, redirect } = await body(request)
  if (typeof email !== 'string' || !email.includes('@')) throw new HttpError(400, { nl: 'Vul een geldig e-mailadres in', en: 'Enter a valid email address' })

  // The link in the email comes back to /api/auth/verify on this site.
  // The site's own domain in production; otherwise the request's own origin
  const callback = new URL('/api/auth/verify', PINNED_SITE ? SITE_URL : request.nextUrl.origin)
  callback.searchParams.set('next', safeRedirectPath(typeof redirect === 'string' ? redirect : null))

  const { error } = await (await db()).auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: callback.toString() },
  })
  if (error) {
    console.error('Error sending magic link:', error)
    if (error.status === 429) throw new HttpError(429, { nl: 'Even geduld: je kunt zo weer een link aanvragen.', en: 'One moment: you can request another link shortly.' })
    throw new HttpError(500, { nl: 'De link kon niet worden verstuurd', en: 'The link could not be sent' })
  }
  return NextResponse.json({ ok: true })
})
