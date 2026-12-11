'use client'

import { useState } from 'react'
import { Mail, CheckCircle2 } from 'lucide-react'
import { Button } from './ui/Button'

/** Email-only login: Supabase sends a link, no password */
export default function LoginForm({ redirect = '/', compact = false }: { redirect?: string; compact?: boolean }) {
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState('sending')
    setError(null)
    try {
      const res = await fetch('/api/auth/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, redirect }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'De link kon niet worden verstuurd')
      setState('sent')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Er ging iets mis')
      setState('idle')
    }
  }

  if (state === 'sent') {
    return (
      <div className="flex items-start gap-3 rounded-lg bg-secondary p-4 text-secondary-foreground">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
        <div className="text-sm">
          <p className="font-medium">Check je mail</p>
          <p className="mt-0.5 text-foreground/70">
            We stuurden een link naar <span className="font-medium text-foreground">{email}</span>. Open hem op dit
            apparaat om verder te gaan.
          </p>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className={compact ? 'flex flex-col gap-2 sm:flex-row' : 'space-y-3'}>
      <label className="sr-only" htmlFor="login-email">
        E-mailadres
      </label>
      <input
        id="login-email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder="jij@voorbeeld.nl"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="input flex-1"
      />
      <Button type="submit" size="lg" disabled={state === 'sending'} className={compact ? '' : 'w-full'}>
        <Mail />
        {state === 'sending' ? 'Versturen…' : 'Stuur inloglink'}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </form>
  )
}
