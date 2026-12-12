import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Next.js proxy (formerly "middleware"). Keeps the Supabase Auth session fresh: the access token is short-lived, and
// refreshing it here writes the new tokens back to the browser's cookies.
export async function proxy(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  let response = NextResponse.next({ request })

  if (!supabaseUrl || !supabaseAnonKey) {
    return response
  }

  // Visitors without a Supabase session cookie: nothing to refresh, so skip
  // the round trip to Supabase Auth
  if (!request.cookies.getAll().some((c) => c.name.startsWith('sb-'))) {
    return response
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        )
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value)
        )
      }
    }
  })

  // Do not put code between createServerClient and getUser: getUser is what
  // triggers the refresh.
  await supabase.auth.getUser()

  return response
}

export const config = {
  matcher: [
    // Everything except static files and images
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'
  ]
}
