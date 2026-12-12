import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/session'
import { recognizeBooks } from '@/lib/recognize'

export const maxDuration = 60

const MAX_FILES = 4
const MAX_BYTES = 10 * 1024 * 1024

export async function POST(request: NextRequest) {
  try {
    await requireAuth()
  } catch {
    return NextResponse.json({ error: 'Log eerst in' }, { status: 401 })
  }

  const form = await request.formData()
  const files = form.getAll('image').filter((f): f is File => f instanceof File && f.size > 0)
  if (files.length === 0) {
    return NextResponse.json({ error: 'Geen foto ontvangen' }, { status: 400 })
  }
  if (files.length > MAX_FILES || files.some((f) => f.size > MAX_BYTES || !f.type.startsWith('image/'))) {
    return NextResponse.json({ error: `Maximaal ${MAX_FILES} foto's van elk 10 MB` }, { status: 400 })
  }

  try {
    // The photos are only held in memory for this request and never stored
    const books = await recognizeBooks(files)
    return NextResponse.json({ books })
  } catch (error) {
    console.error('Recognition failed:', error)
    return NextResponse.json({ error: 'Het lezen van de foto lukte niet. Probeer het nog eens.' }, { status: 502 })
  }
}
