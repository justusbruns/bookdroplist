import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'

// One client per request, acting as the visitor: the anon key plus the
// logged-in user's Supabase Auth session from the cookies. Row Level Security
// in the database decides what that user may read and change, so the app needs
// no service-role key.
export const createSupabaseServerClient = cache(async function createSupabaseServerClient() {
  // Read cookies first: this also marks every page that uses it as dynamic
  const cookieStore = await cookies()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    return null
  }

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The middleware refreshes the session, so this can be ignored.
        }
      }
    }
  })
})
