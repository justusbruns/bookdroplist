'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Loader2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { api, errorText } from '@/lib/client'

/** Your name, shown to list owners when you ask for a book */
export default function NameForm({ initial }: { initial: string | null }) {
  const router = useRouter()
  const [name, setName] = useState(initial ?? '')
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)
  const changed = name.trim() !== (initial ?? '')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setState('saving')
    setError(null)
    try {
      await api('/api/me/profile', { method: 'PATCH', body: { displayName: name } })
      setState('saved')
      router.refresh()
    } catch (err) {
      setError(errorText(err, 'Opslaan lukte niet'))
      setState('idle')
    }
  }

  return (
    <form onSubmit={save}>
      <label htmlFor="display-name" className="mb-1 block text-sm font-medium">
        Naam
      </label>
      <div className="flex gap-2">
        <input
          id="display-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setState('idle')
          }}
          placeholder="Bijvoorbeeld: Sanne"
          autoComplete="given-name"
          maxLength={60}
          className="input flex-1"
        />
        <Button type="submit" size="lg" disabled={!changed || state === 'saving'} className="px-4">
          {state === 'saving' ? <Loader2 className="animate-spin" /> : state === 'saved' && !changed ? <Check /> : null}
          {state === 'saved' && !changed ? 'Opgeslagen' : 'Opslaan'}
        </Button>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Zien anderen als je om een boek vraagt. Je e-mailadres zien ze ook, zodat ze je kunnen antwoorden.
      </p>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  )
}
