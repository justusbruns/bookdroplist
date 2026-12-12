import 'server-only'

// OpenStreetMap Nominatim. Usage policy: identify the app, at most ~1 request
// per second, cache results. Fine at this scale.
const NOMINATIM = 'https://nominatim.openstreetmap.org'
const HEADERS = { 'User-Agent': 'Leesplank/1.0 (book list app)', 'Accept-Language': 'nl' }

interface NominatimAddress {
  road?: string
  house_number?: string
  neighbourhood?: string
  suburb?: string
  quarter?: string
  city_district?: string
  village?: string
  town?: string
  city?: string
  municipality?: string
}

/** Neighbourhood name for a private list, or street + number for a public spot */
export async function placeName(lat: number, lng: number, kind: 'private' | 'public'): Promise<string | null> {
  try {
    const url = new URL(`${NOMINATIM}/reverse`)
    url.searchParams.set('lat', String(lat))
    url.searchParams.set('lon', String(lng))
    url.searchParams.set('format', 'jsonv2')
    url.searchParams.set('zoom', kind === 'public' ? '18' : '16')
    url.searchParams.set('addressdetails', '1')
    const res = await fetch(url, { headers: HEADERS, next: { revalidate: 604800 } })
    if (!res.ok) return null
    const data = (await res.json()) as { address?: NominatimAddress }
    const a = data.address
    if (!a) return null
    const town = a.city || a.town || a.village || a.municipality
    const area = a.neighbourhood || a.suburb || a.quarter || a.city_district
    if (kind === 'public' && a.road) {
      return [a.road + (a.house_number ? ` ${a.house_number}` : ''), town].filter(Boolean).join(', ')
    }
    return [area, town].filter(Boolean).join(', ') || null
  } catch {
    return null
  }
}

/** Dutch postcode (or place name) to coordinates */
export async function geocode(query: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const q = query.trim()
  if (!q) return null
  try {
    const url = new URL(`${NOMINATIM}/search`)
    const pc = q.replace(/\s+/g, '').toUpperCase()
    if (/^\d{4}[A-Z]{0,2}$/.test(pc)) {
      url.searchParams.set('postalcode', pc.slice(0, 4) + (pc.length > 4 ? ' ' + pc.slice(4) : ''))
    } else {
      url.searchParams.set('q', q)
    }
    url.searchParams.set('countrycodes', 'nl,be')
    url.searchParams.set('format', 'jsonv2')
    url.searchParams.set('limit', '1')
    const res = await fetch(url, { headers: HEADERS, next: { revalidate: 604800 } })
    if (!res.ok) return null
    const [hit] = (await res.json()) as { lat: string; lon: string; display_name: string }[]
    if (!hit) return null
    return { lat: Number(hit.lat), lng: Number(hit.lon), label: hit.display_name.split(',').slice(0, 2).join(',') }
  } catch {
    return null
  }
}

/** Same grid as the database trigger, so the client never holds a finer value */
export function roundPrivate(lat: number, lng: number): { lat: number; lng: number } {
  return { lat: Math.round(lat / 0.005) * 0.005, lng: Math.round(lng / 0.0075) * 0.0075 }
}
