import { NextRequest, NextResponse } from 'next/server'
import { authed, body, handle, HttpError } from '@/lib/api'

const PASSWORD_MIN = 8

// Set or change my password; afterwards I can sign in with it as well as with a link
export const POST = handle(async (request: NextRequest) => {
  const { client } = await authed()
  const { password } = await body(request)
  if (typeof password !== 'string' || password.length < PASSWORD_MIN) {
    throw new HttpError(400, { nl: `Kies minstens ${PASSWORD_MIN} tekens`, en: `Choose at least ${PASSWORD_MIN} characters` })
  }
  if (password.length > 72) throw new HttpError(400, { nl: 'Hooguit 72 tekens', en: 'At most 72 characters' })
  const { error } = await client.auth.updateUser({ password })
  if (error) {
    console.error('Setting a password failed', error.code, error.message)
    if (error.code === 'weak_password') throw new HttpError(400, { nl: 'Dit wachtwoord is te zwak of te bekend', en: 'This password is too weak or too common' })
    if (error.code === 'same_password') throw new HttpError(400, { nl: 'Dit is al je wachtwoord', en: 'This already is your password' })
    if (error.code === 'reauthentication_needed') throw new HttpError(403, { nl: 'Log opnieuw in met een link en probeer het dan nog eens', en: 'Log in again with a link, then try again' })
    throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  }
  return NextResponse.json({ ok: true })
})
