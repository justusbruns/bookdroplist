'use client'

import { useState } from 'react'
import { Mail, CheckCircle2 } from 'lucide-react'
import { Button } from './ui/Button'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from './i18n/LocaleProvider'

const m = messages(
  {
    sendFailed: 'De link kon niet worden verstuurd',
    checkMail: 'Check je mail',
    sentTo: 'We stuurden een link naar',
    openHere: 'Open hem op dit apparaat om verder te gaan.',
    email: 'E-mailadres',
    placeholder: 'jij@voorbeeld.nl',
    sending: 'Versturen…',
    send: 'Stuur inloglink',
  },
  {
    sendFailed: 'The link could not be sent',
    checkMail: 'Check your email',
    sentTo: 'We sent a link to',
    openHere: 'Open it on this device to continue.',
    email: 'Email address',
    placeholder: 'you@example.com',
    sending: 'Sending…',
    send: 'Send login link',
  },
)

/** Email-only login: Supabase sends a link, no password */
export default function LoginForm({ redirect = '/', compact = false }: { redirect?: string; compact?: boolean }) {
  const t = useT(m)
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState('sending')
    setError(null)
    try {
      await api('/api/auth/request', { method: 'POST', body: { email, redirect } })
      setState('sent')
    } catch (err) {
      setError(errorText(err, t.sendFailed))
      setState('idle')
    }
  }

  if (state === 'sent') {
    return (
      <div className="flex items-start gap-3 rounded-lg bg-secondary p-4 text-secondary-foreground">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
        <div className="text-sm">
          <p className="font-medium">{t.checkMail}</p>
          <p className="mt-0.5 text-foreground/70">
            {t.sentTo} <span className="font-medium text-foreground">{email}</span>. {t.openHere}
          </p>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className={compact ? 'flex flex-col gap-2 sm:flex-row' : 'space-y-3'}>
      <label className="sr-only" htmlFor="login-email">
        {t.email}
      </label>
      <input
        id="login-email"
        type="email"
        required
        autoComplete="email"
        inputMode="email"
        placeholder={t.placeholder}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="input flex-1"
      />
      <Button type="submit" size="lg" disabled={state === 'sending'} className={compact ? '' : 'w-full'}>
        <Mail />
        {state === 'sending' ? t.sending : t.send}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </form>
  )
}
