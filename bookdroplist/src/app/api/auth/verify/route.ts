import { NextRequest, NextResponse } from 'next/server'
import { verifyMagicLink } from '@/lib/auth'
import { cookies } from 'next/headers'
import { createSessionToken, SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from '@/lib/session'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')

    if (!token) {
      return NextResponse.redirect(new URL('/?error=missing-token', request.url))
    }

    // Verify the magic link token
    const user = await verifyMagicLink(token)

    if (!user) {
      return NextResponse.redirect(new URL('/?error=invalid-token', request.url))
    }

    // Create session cookie (30 days)
    const cookieStore = await cookies()
    cookieStore.set(SESSION_COOKIE, createSessionToken(user.id, user.email), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: SESSION_MAX_AGE_SECONDS,
      path: '/'
    })

    // Check if there's a redirect URL (for after creating a list)
    const redirect = searchParams.get('redirect')
    // Only same-site paths: "/list/abc" yes, "https://evil.example" or "//evil.example" no
    if (redirect && redirect.startsWith('/') && !redirect.startsWith('//') && !redirect.startsWith('/\\')) {
      return NextResponse.redirect(new URL(redirect, request.url))
    }

    // Default redirect to dashboard
    return NextResponse.redirect(new URL('/dashboard', request.url))

  } catch (error) {
    console.error('Error in magic link verification:', error)
    return NextResponse.redirect(new URL('/?error=verification-failed', request.url))
  }
}