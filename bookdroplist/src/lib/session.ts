import { cache } from 'react'
import { unstable_rethrow } from 'next/navigation'
import { bearerToken, createSupabaseServerClient } from './supabase'
import { HttpError } from './errors'

export interface SessionData {
  userId: string
  email: string
}

// cache(): layout, page and metadata share one lookup per request
export const getSession = cache(async function getSession(): Promise<SessionData | null> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return null

    // getClaims() verifies the token: locally with the project's signing keys
    // when they are asymmetric (no network call), else via Supabase Auth.
    // getSession() alone would trust whatever is in the cookie.
    // A token from the command line is checked the same way as a cookie
    const { data, error } = await supabase.auth.getClaims((await bearerToken()) ?? undefined)
    const claims = data?.claims
    if (error || !claims?.sub || typeof claims.email !== 'string' || !claims.email) {
      return null
    }

    return { userId: claims.sub, email: claims.email }
  } catch (error) {
    // Let Next.js see its own control-flow errors (dynamic rendering, redirects)
    unstable_rethrow(error)
    // An API token the server cannot use yet: say so, rather than "log in first"
    if (error instanceof HttpError) throw error
    console.error('Error getting session:', error)
    return null
  }
})
