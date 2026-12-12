import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase'
import { safeRedirectPath } from '@/lib/redirect'

export async function POST(request: NextRequest) {
  try {
    const { email, redirect } = await request.json()

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'Vul een geldig e-mailadres in' }, { status: 400 })
    }

    const supabase = await createSupabaseServerClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Inloggen is nu niet beschikbaar' }, { status: 500 })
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
        { error: status === 429 ? 'Even geduld: je kunt zo weer een link aanvragen.' : 'De link kon niet worden verstuurd' },
        { status }
      )
    }

    return NextResponse.json({
      success: true,
      message: 'Link verstuurd'
    })
  } catch (error) {
    console.error('Error in magic link request:', error)
    return NextResponse.json({ error: 'De link kon niet worden verstuurd' }, { status: 500 })
  }
}
