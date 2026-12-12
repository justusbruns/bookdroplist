import 'server-only'

const USER_AGENT = 'Leesplank/1.0 (https://bookdroplist.vercel.app)'

export const DAY = 86400
const WEEK = 7 * DAY

/**
 * GET a JSON API with the app's User-Agent, Next's data cache and a timeout.
 * Null on any failure: callers treat a missing answer as "not found".
 */
export async function fetchJson<T>(
  url: string | URL,
  { revalidate = WEEK, headers }: { revalidate?: number; headers?: Record<string, string> } = {},
): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, ...headers },
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

/** URL with query parameters */
export function withParams(base: string, params: Record<string, string>): URL {
  const url = new URL(base)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  return url
}
