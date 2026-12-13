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
  let google: { status: number; error?: string; reason?: string; detail?: unknown; found?: number }
  const hide = (v: unknown) => JSON.parse(JSON.stringify(v ?? null).replaceAll(key || '\u0000', '…'))
  try {
    const res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    const data = await res.json().catch(() => null)
    google = res.ok
      ? { status: res.status, found: data?.totalItems ?? 0 }
      : {
          status: res.status,
          error: hide(String(data?.error?.message ?? '').slice(0, 300)),
          // SERVICE_DISABLED: the Books API is off in the key's project;
          // API_KEY_SERVICE_BLOCKED: the key's API restrictions leave it out
          reason: hide(data?.error?.details?.find((d: { reason?: string }) => d.reason)?.reason ?? data?.error?.errors?.[0]?.reason),
          detail: hide(data?.error?.details?.map((d: { metadata?: unknown }) => d.metadata).filter(Boolean)),
        }
  } catch (error) {
    google = { status: 0, error: String(error).slice(0, 200) }
  }
  return NextResponse.json({ googleBooks: { keySet: !!key, ...google } }, { headers: { 'Cache-Control': 'no-store' } })
}
