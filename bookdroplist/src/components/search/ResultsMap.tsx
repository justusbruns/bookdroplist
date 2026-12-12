'use client'

import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import L from 'leaflet'
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import Link from 'next/link'
import { bookCount } from '@/lib/text'
import type { LocationKind } from '@/lib/types'

export interface MapSpot {
  slug: string
  name: string
  kind: LocationKind
  lat: number
  lng: number
  count: number
  minutes: number | null
}

const pin = L.divIcon({
  className: '',
  html: '<div style="width:22px;height:22px;border-radius:9999px;background:#155dfb;border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
})

function Fit({ spots, me }: { spots: MapSpot[]; me: { lat: number; lng: number } | null }) {
  const map = useMap()
  useEffect(() => {
    const points: [number, number][] = spots.map((s) => [s.lat, s.lng])
    if (me) points.push([me.lat, me.lng])
    if (points.length === 1) map.setView(points[0], 14)
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 })
  }, [map, spots, me])
  return null
}

function SpotPopup({ s }: { s: MapSpot }) {
  return (
    <Popup>
      <Link href={`/l/${s.slug}`} className="font-medium">{s.name}</Link>
      <br />
      {bookCount(s.count)}
      {s.minutes !== null && <> · {s.minutes} min fietsen</>}
      {s.kind === 'private' && <><br /><span style={{ color: '#6b7280' }}>Buurt, geen exact adres</span></>}
    </Popup>
  )
}

/** OpenStreetMap: pins for public spots, soft circles for private (~500 m) */
export default function ResultsMap({ spots, me }: { spots: MapSpot[]; me: { lat: number; lng: number } | null }) {
  const center: [number, number] = me ? [me.lat, me.lng] : spots[0] ? [spots[0].lat, spots[0].lng] : [52.37, 4.9]
  return (
    <MapContainer center={center} zoom={13} scrollWheelZoom={false} className="h-full w-full">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Fit spots={spots} me={me} />
      {me && <CircleMarker center={[me.lat, me.lng]} radius={7} pathOptions={{ color: '#fff', weight: 3, fillColor: '#111827', fillOpacity: 1 }} />}
      {spots.map((s) =>
        s.kind === 'public' ? (
          <Marker key={s.slug} position={[s.lat, s.lng]} icon={pin}>
            <SpotPopup s={s} />
          </Marker>
        ) : (
          <Circle key={s.slug} center={[s.lat, s.lng]} radius={300} pathOptions={{ color: '#155dfb', weight: 1, fillOpacity: 0.15 }}>
            <SpotPopup s={s} />
          </Circle>
        ),
      )}
    </MapContainer>
  )
}
