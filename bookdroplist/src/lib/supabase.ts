import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies, headers } from 'next/headers'
import { cache } from 'react'
import { supabaseEnv } from './env'
import { accessTokenFor } from './apiTokens'

// One client per request, acting as the visitor: the anon key plus the
// logged-in user's Supabase Auth session from the cookies. Row Level Security
// in the database decides what that user may read and change. (Only the first
// use of a personal API token needs the service-role key, to sign in as its user.)
export const createSupabaseServerClient = cache(async function createSupabaseServerClient() {
  // Read cookies first: this also marks every page that uses it as dynamic
  const cookieStore = await cookies()
  const env = supabaseEnv()
  if (!env) return null

  // The command line (and agents using it) sends the user's own Supabase
  // access token instead of cookies; RLS treats it exactly the same
  const token = await bearerToken()
  if (token) {
    return createClient(env.url, env.anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a Server Component, where cookies are read-only. The
          // proxy refreshes the session, so this can be ignored.
        }
      },
    },
  })
})

/**
 * The Supabase access token of a request with "Authorization: Bearer …", or null.
 * The bearer is either a Supabase access token itself (after `leesplank login`)
 * or a personal API token ("lp_…"), which stands for a session of its user.
 */
export const bearerToken = cache(async function bearerToken(): Promise<string | null> {
  const value = (await headers()).get('authorization') ?? ''
  const match = /^Bearer\s+([A-Za-z0-9._-]+)$/.exec(value)
  if (!match) return null
  if (match[1].startsWith('lp_')) return accessTokenFor(match[1])
  return match[1]
})
