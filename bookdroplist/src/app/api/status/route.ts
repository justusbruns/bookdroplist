import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

// Whether the book sources answer from here: for finding out why covers are
// missing. Says whether a Google Books key is set, never the key itself.
export async function GET() {
  const key = process.env.GOOGLE_BOOKS_API_KEY
  const url = new URL('https://www.googleapis.com/books/v1/volumes')
  url.searchParams.set('q', 'intitle:Deliciously Ella with Friends')
  url.searchParams.set('maxResults', '1')
  if (key) url.searchParams.set('key', key)
  let google: { status: number; error?: string; found?: number }
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    const data = await res.json().catch(() => null)
    google = res.ok
      ? { status: res.status, found: data?.totalItems ?? 0 }
      : { status: res.status, error: String(data?.error?.message ?? '').replaceAll(key ?? '\u0000', '…').slice(0, 300) }
  } catch (error) {
    google = { status: 0, error: String(error).slice(0, 200) }
  }
  return NextResponse.json({ googleBooks: { keySet: !!key, ...google } }, { headers: { 'Cache-Control': 'no-store' } })
}
