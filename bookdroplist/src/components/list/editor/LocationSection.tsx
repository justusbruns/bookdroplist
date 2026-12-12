'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Crosshair, Loader2, MapPin } from 'lucide-react'
import { Button } from '../../ui/Button'
import { api, currentPosition, errorText, geocode } from '@/lib/client'
import { cn } from '@/lib/cn'
import type { LocationKind } from '@/lib/types'

/**
 * Where the books are. At home only the neighbourhood is shown (the server
 * rounds to ~500 m); a public spot such as a minibieb is shown exactly.
 */
export default function LocationSection({
  slug,
  initial,
  onError,
  onNotice,
}: {
  slug: string
  initial: { kind: LocationKind; name: string | null; set: boolean }
  onError: (message: string | null) => void
  onNotice: (message: string | null) => void
}) {
  const router = useRouter()
  const [kind, setKind] = useState(initial.kind)
  const [name, setName] = useState(initial.name)
  const [isSet, setIsSet] = useState(initial.set)
  const [postcode, setPostcode] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(where: () => Promise<{ lat: number; lng: number } | null>) {
    setBusy(true)
    onError(null)
    try {
      const point = await where()
      const { locationName } = await api<{ locationName: string | null }>(`/api/lists/${slug}`, {
        method: 'PATCH',
        body: { location: point && { lat: point.lat, lng: point.lng, kind } },
      })
      setIsSet(!!point)
      setName(locationName)
      onNotice(!point ? null : kind === 'private' ? 'Locatie opgeslagen, afgerond op ongeveer 500 meter.' : 'Locatie opgeslagen.')
      router.refresh()
    } catch (err) {
      onError(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2 className="section-title">Waar staan de boeken?</h2>
      <div className="mt-2 inline-flex rounded-lg border bg-muted p-1 text-sm">
        {(['private', 'public'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={cn('rounded-md px-3 py-1.5', kind === k ? 'bg-card font-medium shadow-sm' : 'text-muted-foreground')}
          >
            {k === 'private' ? 'Bij mij thuis' : 'Openbare plek'}
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {kind === 'private'
          ? 'We tonen alleen je buurt, afgerond op ongeveer 500 meter. Je adres blijft geheim.'
          : 'Een minibieb of boekenkast: de precieze plek is zichtbaar op de kaart.'}
      </p>
      {isSet && (
        <p className="mt-3 flex items-center gap-2 text-sm">
          <MapPin className="size-4 text-primary" />
          {name ?? 'Locatie ingesteld'}
          <button type="button" onClick={() => save(async () => null)} className="text-muted-foreground underline hover:text-foreground">
            weghalen
          </button>
        </p>
      )}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button variant="outline" onClick={() => save(() => currentPosition(kind === 'public'))} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Crosshair />} Gebruik mijn locatie
        </Button>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (postcode.trim()) save(() => geocode(postcode))
          }}
          className="flex flex-1 gap-2"
        >
          <input value={postcode} onChange={(e) => setPostcode(e.target.value)} placeholder="Of postcode, bv. 1012 AB" className="input flex-1" />
          <Button type="submit" variant="secondary" disabled={busy}>Zet</Button>
        </form>
      </div>
    </section>
  )
}
