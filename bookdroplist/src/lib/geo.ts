import 'server-only'
import { fetchJson, withParams } from './http'
import type { LocationKind } from './types'

// OpenStreetMap Nominatim. Usage policy: identify the app, at most ~1 request
// per second, cache results. Fine at this scale.
const NOMINATIM = 'https://nominatim.openstreetmap.org'
const nominatim = <T>(path: string, params: Record<string, string>) =>
  fetchJson<T>(withParams(`${NOMINATIM}/${path}`, { format: 'jsonv2', ...params }), {
    headers: { 'Accept-Language': 'nl' },
  })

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
export async function placeName(lat: number, lng: number, kind: LocationKind): Promise<string | null> {
  const data = await nominatim<{ address?: NominatimAddress }>('reverse', {
    lat: String(lat),
    lon: String(lng),
    zoom: kind === 'public' ? '18' : '16',
    addressdetails: '1',
  })
  const a = data?.address
  if (!a) return null
  const town = a.city || a.town || a.village || a.municipality
  const area = a.neighbourhood || a.suburb || a.quarter || a.city_district
  if (kind === 'public' && a.road) {
    return [a.road + (a.house_number ? ` ${a.house_number}` : ''), town].filter(Boolean).join(', ')
  }
  return [area, town].filter(Boolean).join(', ') || null
}

/** Dutch postcode (or place name) to coordinates */
export async function geocode(query: string): Promise<{ lat: number; lng: number; label: string } | null> {
  const q = query.trim()
  if (!q) return null
  const pc = q.replace(/\s+/g, '').toUpperCase()
  const where: Record<string, string> = /^\d{4}[A-Z]{0,2}$/.test(pc)
    ? { postalcode: pc.slice(0, 4) + (pc.length > 4 ? ' ' + pc.slice(4) : '') }
    : { q }
  const hits = await nominatim<{ lat: string; lon: string; display_name: string }[]>('search', {
    ...where,
    countrycodes: 'nl,be',
    limit: '1',
  })
  const hit = hits?.[0]
  if (!hit) return null
  return { lat: Number(hit.lat), lng: Number(hit.lon), label: hit.display_name.split(',').slice(0, 2).join(',') }
}

/** Same grid as the database trigger, so the client never holds a finer value */
export function roundPrivate(lat: number, lng: number): { lat: number; lng: number } {
  return { lat: Math.round(lat / 0.005) * 0.005, lng: Math.round(lng / 0.0075) * 0.0075 }
}
