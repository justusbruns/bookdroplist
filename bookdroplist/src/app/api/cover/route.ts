import { NextRequest } from 'next/server'
import { isCoverHost } from '@/lib/cover'
import { USER_AGENT } from '@/lib/brand'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages({ noUrl: 'Geen adres', unknownSource: 'Onbekende bron' }, { noUrl: 'No address', unknownSource: 'Unknown source' })

const MAX_BYTES = 3_000_000
const YEAR = 31_536_000

function notFound(maxAge: number) {
  // A missing cover is remembered for a while, so the generated cover shows at once
  return new Response(null, { status: 404, headers: { 'Cache-Control': `public, max-age=${maxAge}, s-maxage=${maxAge}` } })
}

/**
 * A book cover from a known source, cached for a year by the CDN and the
 * browser. Redirects are followed by hand, each one checked against the list.
 */
export async function GET(request: NextRequest) {
  let url: URL
  try {
    url = new URL(request.nextUrl.searchParams.get('u') ?? '')
  } catch {
    return new Response((await getT(m)).noUrl, { status: 400 })
  }
  if (!isCoverHost(url.hostname)) return new Response((await getT(m)).unknownSource, { status: 400 })
  url.protocol = 'https:'

  try {
    let res: Response | null = null
    for (let hop = 0; hop < 5; hop++) {
      res = await fetch(url, {
        redirect: 'manual',
        headers: { 'User-Agent': USER_AGENT, Accept: 'image/*' },
        signal: AbortSignal.timeout(10_000),
      })
      const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
      if (!location) break
      url = new URL(location, url)
      if (url.protocol !== 'https:' || !isCoverHost(url.hostname, { redirect: true })) return notFound(86400)
      res = null
    }
    if (!res || !res.ok) return notFound(86400)

    const type = res.headers.get('content-type') ?? ''
    if (!type.startsWith('image/')) return notFound(86400)
    const body = await res.arrayBuffer()
    // Open Library answers unknown covers with a tiny placeholder
    if (body.byteLength < 1000 || body.byteLength > MAX_BYTES) return notFound(86400)

    return new Response(body, {
      headers: {
        'Content-Type': type,
        'Cache-Control': `public, max-age=${YEAR}, s-maxage=${YEAR}, immutable`,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    // A slow source: try again soon
    return notFound(60)
  }
}
