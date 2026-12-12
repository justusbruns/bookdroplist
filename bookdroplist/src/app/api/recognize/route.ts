import { NextRequest, NextResponse } from 'next/server'
import { handle, HttpError } from '@/lib/api'
import { getSession } from '@/lib/session'
import { recognizeBooks } from '@/lib/recognize'

export const maxDuration = 60

const MAX_FILES = 4
const MAX_BYTES = 10 * 1024 * 1024

// Photos in, checklist out. The photos are only held in memory for this
// request and never stored.
export const POST = handle(async (request: NextRequest) => {
  if (!(await getSession())) throw new HttpError(401, 'Log eerst in')

  const form = await request.formData()
  const files = form.getAll('image').filter((f): f is File => f instanceof File && f.size > 0)
  if (!files.length) throw new HttpError(400, 'Geen foto ontvangen')
  if (files.length > MAX_FILES || files.some((f) => f.size > MAX_BYTES || !f.type.startsWith('image/'))) {
    throw new HttpError(400, `Maximaal ${MAX_FILES} foto's van elk 10 MB`)
  }

  try {
    return NextResponse.json({ books: await recognizeBooks(files) })
  } catch (error) {
    console.error('Recognition failed:', error)
    throw new HttpError(502, 'Het lezen van de foto lukte niet. Probeer het nog eens.')
  }
})
