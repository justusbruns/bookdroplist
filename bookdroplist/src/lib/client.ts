// Browser-side calls to our own API. Errors carry the server's Dutch message.
import { edgeFor, shrinkImage } from './shrinkImage'
import type { RecognizeEvent, RecognizedBook, WorkCandidate } from './types'

/** English when the page is in English (the <html lang> the layout sets), else Dutch */
const en = () => typeof document !== 'undefined' && document.documentElement.lang === 'en'

/** Below this, a book read from a photo starts unticked */
export const CONFIDENT = 0.6

/**
 * JSON request to our API. On failure it throws an Error with the server's
 * message, or an empty message so errorText's fallback is shown.
 */
export async function api<T = Record<string, unknown>>(
  url: string,
  { method = 'GET', body, signal }: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await fetch(url, {
    method,
    signal,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error ?? '')
  return data as T
}

/** The message to show for a caught error */
export function errorText(err: unknown, fallback = en() ? 'Something went wrong' : 'Er ging iets mis'): string {
  return err instanceof Error && err.message ? err.message : fallback
}

/**
 * Photos to a checklist, shrunk in the browser first, at most four. onEvent
 * sees the reads as soon as the photo is read and then each match; the
 * promise ends with every book matched, each work once.
 */
export async function recognizePhotos(
  files: FileList | File[],
  onEvent?: (event: RecognizeEvent) => void,
): Promise<RecognizedBook[]> {
  const form = new FormData()
  const photos = Array.from(files).slice(0, 4)
  for (const f of photos) form.append('image', await shrinkImage(f, edgeFor(photos.length)), 'foto.jpg')
  return readEvents(await fetch('/api/recognize', { method: 'POST', body: form }), en() ? 'Reading the photo failed' : 'Het lezen van de foto lukte niet', onEvent)
}

/**
 * A link (an article, a Goodreads shelf, an Open Library list) or pasted text
 * to a checklist. The same events as a photo, after a 'source' event with a
 * name for the list.
 */
export async function importLink(
  input: string,
  onEvent?: (event: RecognizeEvent) => void,
  { titles = false }: { titles?: boolean } = {},
): Promise<RecognizedBook[]> {
  const res = await fetch('/api/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    // titles: one per line, looked up as typed
    body: JSON.stringify({ input, titles }),
  })
  return readEvents(res, en() ? 'Reading this link failed' : 'Deze link lezen lukte niet', onEvent)
}

/** The stream of JSON lines from recognize or import, event by event */
async function readEvents(
  res: Response,
  failure: string,
  onEvent?: (event: RecognizeEvent) => void,
): Promise<RecognizedBook[]> {
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || failure)
  }

  const books = new Map<string, RecognizedBook>()
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    buffer += value ?? ''
    const lines = done ? [buffer] : buffer.split('\n')
    buffer = done ? '' : lines.pop()!
    for (const line of lines) {
      if (!line.trim()) continue
      const event = JSON.parse(line) as RecognizeEvent
      if (event.type === 'error') throw new Error(event.message)
      if (event.type === 'read') event.books.forEach((b) => books.set(b.key, b))
      else if (event.type === 'match' || event.type === 'reread') books.set(event.book.key, event.book)
      onEvent?.(event)
    }
    if (done) break
  }
  const works = new Set<string>()
  return [...books.values()].filter((b) => !b.workId || (!works.has(b.workId) && !!works.add(b.workId)))
}

/** A scanned ISBN to a book; null when unknown or offline */
export async function findIsbn(isbn: string): Promise<WorkCandidate | null> {
  try {
    const { work } = await api<{ work: WorkCandidate | null }>(`/api/isbn/${isbn}`)
    return work ? { ...work, isbn } : null
  } catch {
    return null
  }
}

/** Postcode or place to coordinates */
export function geocode(place: string) {
  return api<{ lat: number; lng: number; label: string }>(`/api/geocode?q=${encodeURIComponent(place.trim())}`)
}

/** The device's position, with a Dutch error to show when it is not available */
export function currentPosition(precise = false): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error(en() ? 'Your browser does not share a location. Enter a postcode.' : 'Je browser deelt geen locatie. Vul een postcode in.'))
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => reject(new Error(en() ? 'Location not available. Enter a postcode.' : 'Locatie niet beschikbaar. Vul een postcode in.')),
      { enableHighAccuracy: precise, timeout: 10000 },
    )
  })
}
