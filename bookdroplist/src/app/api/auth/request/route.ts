import { NextRequest, NextResponse } from 'next/server'
import { body, db, handle, HttpError } from '@/lib/api'
import { safeRedirectPath } from '@/lib/redirect'

// Send a magic link. Supabase Auth sends the email and enforces its own rate limits.
export const POST = handle(async (request: NextRequest) => {
  const { email, redirect } = await body(request)
  if (typeof email !== 'string' || !email.includes('@')) throw new HttpError(400, 'Vul een geldig e-mailadres in')

  // The link in the email comes back to /api/auth/verify on this site.
  // NEXT_PUBLIC_SITE_URL pins the domain; otherwise the request's own origin is used.
  const callback = new URL('/api/auth/verify', process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin)
  callback.searchParams.set('next', safeRedirectPath(typeof redirect === 'string' ? redirect : null))

  const { error } = await (await db()).auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: callback.toString() },
  })
  if (error) {
    console.error('Error sending magic link:', error)
    if (error.status === 429) throw new HttpError(429, 'Even geduld: je kunt zo weer een link aanvragen.')
    throw new HttpError(500, 'De link kon niet worden verstuurd')
  }
  return NextResponse.json({ ok: true })
})
