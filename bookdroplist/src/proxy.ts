import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseEnv } from './lib/env'

// Keeps the Supabase Auth session fresh: the access token is short-lived, and
// refreshing it here writes the new tokens back to the browser's cookies.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const env = supabaseEnv()

  // Visitors without a Supabase session cookie: nothing to refresh, so skip
  // the round trip to Supabase Auth
  if (!env || !request.cookies.getAll().some((c) => c.name.startsWith('sb-'))) {
    return response
  }

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  // Nothing between createServerClient and getUser: getUser triggers the refresh
  await supabase.auth.getUser()

  return response
}

export const config = {
  matcher: [
    // Everything except static files and images
    '/((?!_next/static|_next/image|favicon.ico|zxing/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|wasm)$).*)',
  ],
}
