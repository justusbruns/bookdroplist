// Covers go through /api/cover: one fetch from the source (Open Library
// redirects twice, to a slow archive.org page cached for 3 hours), then the
// CDN and the browser keep it for a year.

/** Where covers come from; the proxy fetches from these only */
const COVER_HOSTS = new Set([
  'covers.openlibrary.org',
  'books.google.com',
  'books.googleusercontent.com',
  'i.gr-assets.com',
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
    return `/api/cover?u=${encodeURIComponent(url)}`
  } catch {
    return url
  }
}
