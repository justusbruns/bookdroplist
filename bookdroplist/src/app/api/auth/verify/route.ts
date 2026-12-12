import { NextRequest, NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { createSupabaseServerClient } from '@/lib/supabase'
import { safeRedirectPath } from '@/lib/redirect'

// Landing page of the magic link. Handles both forms Supabase can send:
// - ?code=...                  (default template, PKCE: same browser only)
// - ?token_hash=...&type=email (custom template, also works on another device)
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const code = params.get('code')
  const tokenHash = params.get('token_hash')
  const type = params.get('type') as EmailOtpType | null
  const next = safeRedirectPath(params.get('next') ?? params.get('redirect'))
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url))

  try {
    const supabase = await createSupabaseServerClient()
    const result = !supabase
      ? null
      : code
        ? await supabase.auth.exchangeCodeForSession(code)
        : tokenHash && type
          ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
          : null
    if (!result || result.error) {
      if (result?.error) console.error('Magic link verification failed:', result.error)
      return to('/inloggen?fout=1')
    }
    return to(next)
  } catch (error) {
    console.error('Error in magic link verification:', error)
    return to('/inloggen?fout=1')
  }
}
