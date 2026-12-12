import { NextRequest, NextResponse } from 'next/server'
import { handle, HttpError } from '@/lib/api'
import { getSession } from '@/lib/session'
import { matchRead, readPhotos, unmatched, type Read } from '@/lib/recognize'
import { mapLimit } from '@/lib/async'
import type { RecognizeEvent } from '@/lib/types'

export const maxDuration = 60

const MAX_FILES = 4
const MAX_BYTES = 10 * 1024 * 1024

// Photos in, checklist out, as a stream of JSON lines: first everything read
// from the spines, then each book as it is matched. The checklist shows up as
// soon as the photo is read; covers follow. The photos are only held in
// memory for this request and never stored.
export const POST = handle(async (request: NextRequest) => {
  if (!(await getSession())) throw new HttpError(401, 'Log eerst in')

  const form = await request.formData()
  const files = form.getAll('image').filter((f): f is File => f instanceof File && f.size > 0)
  if (!files.length) throw new HttpError(400, 'Geen foto ontvangen')
  if (files.length > MAX_FILES || files.some((f) => f.size > MAX_BYTES || !f.type.startsWith('image/'))) {
    throw new HttpError(400, `Maximaal ${MAX_FILES} foto's van elk 10 MB`)
  }

  let reads: Read[]
  try {
    reads = await readPhotos(files)
  } catch (error) {
    console.error('Recognition failed:', error)
    throw new HttpError(502, 'Het lezen van de foto lukte niet. Probeer het nog eens.')
  }

  // Keys unique across photos taken one after another
  const batch = crypto.randomUUID().slice(0, 8)
  const keyed = reads.map((r, i) => ({ r, key: `${batch}-${i}` }))
  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: RecognizeEvent) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      send({ type: 'read', books: keyed.map(({ r, key }) => unmatched(r, key)) })
      await mapLimit(keyed, 8, async ({ r, key }) => {
        try {
          send({ type: 'match', book: await matchRead(r, key) })
        } catch {
          send({ type: 'match', book: { ...unmatched(r, key), confidence: Math.min(r.confidence, 0.5) } })
        }
      })
      controller.close()
    },
  })

  return new NextResponse(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  })
})
