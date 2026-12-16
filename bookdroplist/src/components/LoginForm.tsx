'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Mail, CheckCircle2, KeyRound, Loader2 } from 'lucide-react'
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
    password: 'Wachtwoord',
    logIn: 'Inloggen',
    loginFailed: 'Inloggen lukte niet',
    withPassword: 'Inloggen met wachtwoord',
    withLink: 'Liever een inloglink per mail',
    noPassword: 'Nog geen wachtwoord? Log in met een link en stel er een in bij je profiel.',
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
    password: 'Password',
    logIn: 'Log in',
    loginFailed: 'Logging in failed',
    withPassword: 'Log in with a password',
    withLink: 'Rather get a login link by email',
    noPassword: 'No password yet? Log in with a link and set one in your profile.',
  },
)

/** Login with a link by email, or with a password once one is set in the profile */
export default function LoginForm({ redirect = '/', compact = false }: { redirect?: string; compact?: boolean }) {
  const t = useT(m)
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'link' | 'password'>('link')
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setState('sending')
    setError(null)
    try {
      if (mode === 'password') {
        await api('/api/auth/password', { method: 'POST', body: { email, password } })
        router.replace(redirect)
        router.refresh()
        return
      }
      await api('/api/auth/request', { method: 'POST', body: { email, redirect } })
      setState('sent')
    } catch (err) {
      setError(errorText(err, mode === 'password' ? t.loginFailed : t.sendFailed))
      setState('idle')
    }
  }

  const switchMode = (
    <button
      type="button"
      onClick={() => {
        setMode(mode === 'link' ? 'password' : 'link')
        setError(null)
      }}
      className="text-sm font-medium text-primary hover:underline"
    >
      {mode === 'link' ? t.withPassword : t.withLink}
    </button>
  )

  if (mode === 'password') {
    return (
      <form onSubmit={submit} className="space-y-3">
        <label className="sr-only" htmlFor="login-email">
          {t.email}
        </label>
        <input
          id="login-email"
          type="email"
          name="username"
          required
          autoComplete="username"
          inputMode="email"
          placeholder={t.placeholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input w-full"
        />
        <label className="sr-only" htmlFor="login-password">
          {t.password}
        </label>
        <input
          id="login-password"
          type="password"
          name="password"
          required
          autoComplete="current-password"
          placeholder={t.password}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="input w-full"
        />
        <Button type="submit" size="lg" disabled={state === 'sending'} className="w-full">
          {state === 'sending' ? <Loader2 className="animate-spin" /> : <KeyRound />}
          {t.logIn}
        </Button>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="space-y-1 text-center">
          {switchMode}
          <p className="text-xs text-muted-foreground">{t.noPassword}</p>
        </div>
      </form>
    )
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
      {!compact && <div className="text-center">{switchMode}</div>}
    </form>
  )
}
