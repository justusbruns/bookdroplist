import { cookies } from 'next/headers'
import crypto from 'crypto'
import type { User } from './auth'

export const SESSION_COOKIE = 'auth-session'
export const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60 // 30 days

// The cookie is "<base64url payload>.<base64url HMAC-SHA256>". Without the
// signature anyone could write their own cookie and pose as any user.
function getSessionKey(): Buffer {
  // Prefer a dedicated secret; fall back to the service-role key, which is
  // also server-only, so the app keeps working before SESSION_SECRET is set.
  const secret = process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) {
    throw new Error('SESSION_SECRET is not configured')
  }
  return crypto.createHash('sha256').update(`bookdroplist-session:${secret}`).digest()
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', getSessionKey()).update(payload).digest('base64url')
}

export function createSessionToken(userId: string, email: string): string {
  const data: SessionData = {
    userId,
    email,
    expires: Date.now() + SESSION_MAX_AGE_SECONDS * 1000
  }
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifySessionToken(token: string): SessionData | null {
  const [payload, signature, ...rest] = token.split('.')
  if (!payload || !signature || rest.length > 0) return null

  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    return null
  }

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionData
    if (typeof data.userId !== 'string' || typeof data.email !== 'string' || typeof data.expires !== 'number') {
      return null
    }
    return data
  } catch {
    return null
  }
}

export interface SessionData {
  userId: string
  email: string
  expires: number
}

export async function getSession(): Promise<SessionData | null> {
  try {
    const cookieStore = await cookies()
    const sessionCookie = cookieStore.get(SESSION_COOKIE)

    if (!sessionCookie?.value) {
      return null
    }

    const sessionData = verifySessionToken(sessionCookie.value)

    if (!sessionData) {
      // Unsigned (old-format) or tampered cookie
      return null
    }

    // Check if session has expired
    if (Date.now() > sessionData.expires) {
      // Session expired, clear cookie
      cookieStore.delete(SESSION_COOKIE)
      return null
    }

    return sessionData
  } catch (error) {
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

export async function getUserFromSession(): Promise<User | null> {
  const session = await getSession()

  if (!session) {
    return null
  }

  return {
    id: session.userId,
    email: session.email,
    created_at: '', // We could fetch full user data if needed
    last_login: ''
  }
}