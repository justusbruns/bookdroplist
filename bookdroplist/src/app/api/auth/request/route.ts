import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase'
import { safeRedirectPath } from '@/lib/redirect'

export async function POST(request: NextRequest) {
  try {
    const { email, redirect } = await request.json()

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email address required' }, { status: 400 })
    }

    const supabase = await createSupabaseServerClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Service not configured' }, { status: 500 })
    }

    // The link in the email comes back to /api/auth/verify on this site.
    // NEXT_PUBLIC_SITE_URL pins the domain; otherwise the request's own origin is used.
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin
    const callback = new URL('/api/auth/verify', siteUrl)
    callback.searchParams.set('next', safeRedirectPath(redirect))

    // Supabase Auth sends the email and enforces its own rate limits.
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: callback.toString() }
    })

    if (error) {
      console.error('Error sending magic link:', error)
      const status = error.status === 429 ? 429 : 500
      return NextResponse.json(
        { error: status === 429 ? 'Too many requests. Please wait before requesting another magic link.' : 'Failed to send magic link' },
        { status }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Magic link sent to your email'
    })
  } catch (error) {
    console.error('Error in magic link request:', error)
    return NextResponse.json({ error: 'Failed to send magic link' }, { status: 500 })
  }
}
