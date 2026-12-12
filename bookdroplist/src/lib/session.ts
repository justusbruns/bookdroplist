import { unstable_rethrow } from 'next/navigation'
import { createSupabaseServerClient } from './supabase'

export interface SessionData {
  userId: string
  email: string
}

export async function getSession(): Promise<SessionData | null> {
  try {
    const supabase = await createSupabaseServerClient()
    if (!supabase) return null

    // getUser() checks the token with Supabase Auth; getSession() would only
    // trust what is in the cookie.
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user || !user.email) {
      return null
    }

    return { userId: user.id, email: user.email }
  } catch (error) {
    // Let Next.js see its own control-flow errors (dynamic rendering, redirects)
    unstable_rethrow(error)
    console.error('Error getting session:', error)
    return null
  }
}

export async function requireAuth(): Promise<SessionData> {
  const session = await getSession()

  if (!session) {
    throw new Error('Authentication required')
  }

  return session
}
