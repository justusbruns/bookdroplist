import { NextRequest, NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/supabase'
import { safeRedirectPath } from '@/lib/redirect'

// Landing page of the magic link. Handles both forms Supabase can send:
// - ?code=...                  (default template, PKCE: same browser only)
// - ?token_hash=...&type=email (custom template, also works on another device)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = safeRedirectPath(searchParams.get('next') ?? searchParams.get('redirect'))

  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) {
      return NextResponse.redirect(new URL('/?error=verification-failed', request.url))
    }

    let error: unknown = null
    if (code) {
      ({ error } = await supabase.auth.exchangeCodeForSession(code))
    } else if (tokenHash && type) {
      ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }))
    } else {
      return NextResponse.redirect(new URL('/?error=missing-token', request.url))
    }

    if (error) {
      console.error('Magic link verification failed:', error)
      return NextResponse.redirect(new URL('/?error=invalid-token', request.url))
    }

    return NextResponse.redirect(new URL(next, request.url))
  } catch (error) {
    console.error('Error in magic link verification:', error)
    return NextResponse.redirect(new URL('/?error=verification-failed', request.url))
  }
}
