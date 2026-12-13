'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Crosshair, Loader2, MapPin } from 'lucide-react'
import { Button } from '../../ui/Button'
import { Section, useSave } from '../../ui/Settings'
import { api, currentPosition, geocode } from '@/lib/client'
import { cn } from '@/lib/cn'
import type { LocationKind } from '@/lib/types'
import { messages } from '@/lib/i18n'
import { useT } from '../../i18n/LocaleProvider'

const m = messages(
  {
    title: 'Waar staan de boeken?',
    atHome: 'Bij mij thuis',
    publicSpot: 'Openbare plek',
    privateHint: 'We tonen alleen de buurt, afgerond op zo’n 500 meter.',
    publicHint: 'Een minibieb of boekenkast: de precieze plek is zichtbaar.',
    notSet: 'Nog geen plek',
    locationSet: 'Locatie ingesteld',
    remove: 'Weghalen',
    useMyLocation: 'Mijn locatie',
    postcode: 'Postcode',
    set: 'Zet',
  },
  {
    title: 'Where are the books?',
    atHome: 'At my home',
    publicSpot: 'Public spot',
    privateHint: 'We only show the neighbourhood, rounded to about 500 metres.',
    publicHint: 'A little free library or bookcase: the exact spot is visible.',
    notSet: 'No place yet',
    locationSet: 'Location set',
    remove: 'Remove',
    useMyLocation: 'My location',
    postcode: 'Postcode',
    set: 'Set',
  },
)

/**
 * Where the books are. At home only the neighbourhood is shown (the server
 * rounds to ~500 m); a public spot such as a minibieb is shown exactly.
 */
export default function LocationSection({ slug, initial }: {
  slug: string
  initial: { kind: LocationKind; name: string | null; set: boolean }
}) {
  const router = useRouter()
  const t = useT(m)
  const { state, run } = useSave()
  const [kind, setKind] = useState(initial.kind)
  const [name, setName] = useState(initial.name)
  const [isSet, setIsSet] = useState(initial.set)
  const [postcode, setPostcode] = useState('')
  const busy = state === 'saving'

  async function save(where: () => Promise<{ lat: number; lng: number } | null>) {
    const done = await run(async () => {
      const point = await where()
      const r = await api<{ locationName: string | null }>(`/api/lists/${slug}`, {
        method: 'PATCH',
        body: { location: point && { lat: point.lat, lng: point.lng, kind } },
      })
      return { point, name: r.locationName }
    })
    if (!done) return
    setIsSet(!!done.point)
    setName(done.name)
    setPostcode('')
    router.refresh()
  }

  return (
    <Section title={t.title} state={state}>
      <div className="flex min-h-12 items-center gap-3 px-4 py-2 text-sm">
        <MapPin className={cn('size-4 shrink-0', isSet ? 'text-primary' : 'text-muted-foreground')} />
        <span className={cn('flex-1', isSet ? 'font-medium' : 'text-muted-foreground')}>{isSet ? (name ?? t.locationSet) : t.notSet}</span>
        {isSet && (
          <Button size="sm" variant="ghost" onClick={() => save(async () => null)} disabled={busy}>
            {t.remove}
          </Button>
        )}
      </div>
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-2 rounded-lg bg-muted p-1 text-sm">
          {(['private', 'public'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={cn('rounded-md px-3 py-1.5', kind === k ? 'bg-card font-medium shadow-sm' : 'text-muted-foreground')}
            >
              {k === 'private' ? t.atHome : t.publicSpot}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{kind === 'private' ? t.privateHint : t.publicHint}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => save(() => currentPosition(kind === 'public'))} disabled={busy} className="shrink-0">
            {busy ? <Loader2 className="animate-spin" /> : <Crosshair />} {t.useMyLocation}
          </Button>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (postcode.trim()) save(() => geocode(postcode))
            }}
            className="flex min-w-0 flex-1 gap-2"
          >
            <input value={postcode} onChange={(e) => setPostcode(e.target.value)} placeholder={t.postcode} className="input min-w-0 flex-1" />
            <Button type="submit" variant="secondary" disabled={busy || !postcode.trim()}>{t.set}</Button>
          </form>
        </div>
      </div>
    </Section>
  )
}
