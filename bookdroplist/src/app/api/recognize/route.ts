import { NextRequest, NextResponse } from 'next/server'
import { handle, HttpError } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getLocale } from '@/lib/locale'
import { matchRead, readPhotos, unmatched, type Read } from '@/lib/recognize'
import { limiter } from '@/lib/async'
import type { RecognizeEvent } from '@/lib/types'

export const maxDuration = 60

const MAX_FILES = 4
const MAX_BYTES = 10 * 1024 * 1024

// Photos in, checklist out, as a stream of JSON lines: each book as soon as
// the model has read it, then again once it is matched. The checklist fills
// while the photo is still being read; covers follow. The photos are only held in
// memory for this request and never stored.
export const POST = handle(async (request: NextRequest) => {
  if (!(await getSession())) throw new HttpError(401, { nl: 'Log eerst in', en: 'Log in first' })

  const form = await request.formData()
  const files = form.getAll('image').filter((f): f is File => f instanceof File && f.size > 0)
  if (!files.length) throw new HttpError(400, { nl: 'Geen foto ontvangen', en: 'No photo received' })
  if (files.length > MAX_FILES || files.some((f) => f.size > MAX_BYTES || !f.type.startsWith('image/'))) {
    throw new HttpError(400, { nl: `Maximaal ${MAX_FILES} foto's van elk 10 MB`, en: `At most ${MAX_FILES} photos of 10 MB each` })
  }

  // Keys unique across photos taken one after another
  const batch = crypto.randomUUID().slice(0, 8)
  const locale = await getLocale()
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: RecognizeEvent) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      const limit = limiter(8)
      const matches: Promise<void>[] = []
      let n = 0
      const keyOf = new Map<Read, string>()
      // The read each checklist row shows now; a match for an older read is dropped
      const latest = new Map<string, Read>()
      const match = (r: Read, key: string) =>
        matches.push(
          limit(async () => {
            let book
            try {
              book = await matchRead(r, key)
            } catch {
              book = { ...unmatched(r, key), confidence: Math.min(r.confidence, 0.5) }
            }
            if (latest.get(key) === r) send({ type: 'match', book })
          }),
        )
      // Each book is shown as soon as it is read, and matched right away. A
      // fuller read of a book already shown takes over its row.
      const onRead = (r: Read, replaces?: Read) => {
        const old = replaces && keyOf.get(replaces)
        const key = old ?? `${batch}-${n++}`
        keyOf.set(r, key)
        latest.set(key, r)
        if (old) send({ type: 'reread', book: unmatched(r, key) })
        else send({ type: 'read', books: [unmatched(r, key)] })
        match(r, key)
      }
      try {
        await readPhotos(files, onRead)
        if (!n) send({ type: 'read', books: [] })
      } catch (error) {
        console.error('Recognition failed:', error)
        if (!n) send({
            type: 'error',
            message:
              locale === 'en'
                ? 'Reading the photo failed. Please try again.'
                : 'Het lezen van de foto lukte niet. Probeer het nog eens.',
          })
      }
      await Promise.all(matches)
      controller.close()
    },
  })

  return new NextResponse(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  })
})
