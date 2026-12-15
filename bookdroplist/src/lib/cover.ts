// Covers go through /api/cover: one fetch from the source (Open Library
// redirects twice, to a slow archive.org page cached for 3 hours), then the
// CDN and the browser keep it for a year.

/** Where covers come from; the proxy fetches from these only */
const COVER_HOSTS = new Set([
  'covers.openlibrary.org',
  'books.google.com',
  'books.googleusercontent.com',
  'i.gr-assets.com',
  'cover.biblion.nl',
])

/** Open Library's covers end up on archive.org: allowed as redirect targets only */
export function isCoverHost(host: string, { redirect = false } = {}): boolean {
  return COVER_HOSTS.has(host) || (redirect && (host === 'archive.org' || host.endsWith('.archive.org')))
}

/** The address to show a cover from: through the proxy when it is a known source */
export function coverSrc(url: string): string {
  try {
    const u = new URL(url)
    if (!isCoverHost(u.hostname)) return url
    // Google's thumbnail is 128px wide: ask for a sharper one (zoom=0 would
    // give an "image not available" picture instead)
    if (u.hostname === 'books.google.com' && u.searchParams.get('zoom') === '1' && !u.searchParams.has('fife')) {
      u.searchParams.set('fife', 'w600')
    }
    return `/api/cover?u=${encodeURIComponent(u.toString())}`
  } catch {
    return url
  }
}
