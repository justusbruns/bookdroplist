// Browser-side calls to our own API. Errors carry the server's Dutch message.
import { shrinkImage } from './shrinkImage'
import type { RecognizedBook, WorkCandidate } from './types'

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
export function errorText(err: unknown, fallback = 'Er ging iets mis'): string {
  return err instanceof Error && err.message ? err.message : fallback
}

/** Photos to a checklist: shrunk in the browser first, at most four */
export async function recognizePhotos(files: FileList | File[]): Promise<RecognizedBook[]> {
  const form = new FormData()
  for (const f of Array.from(files).slice(0, 4)) form.append('image', await shrinkImage(f), 'foto.jpg')
  const res = await fetch('/api/recognize', { method: 'POST', body: form })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Het lezen van de foto lukte niet')
  return data.books ?? []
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
    if (!navigator.geolocation) return reject(new Error('Je browser deelt geen locatie. Vul een postcode in.'))
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => reject(new Error('Locatie niet beschikbaar. Vul een postcode in.')),
      { enableHighAccuracy: precise, timeout: 10000 },
    )
  })
}
