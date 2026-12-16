'use client'

import { useState } from 'react'
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const MIN = 8

const m = messages(
  {
    label: 'Wachtwoord',
    placeholder: 'Nieuw wachtwoord',
    show: 'Toon wachtwoord',
    hide: 'Verberg wachtwoord',
    save: 'Instellen',
    saved: 'Ingesteld',
    failed: 'Opslaan lukte niet',
    hint: `Dan kun je ook met je e-mailadres en wachtwoord inloggen, naast de link per mail. Minstens ${MIN} tekens.`,
  },
  {
    label: 'Password',
    placeholder: 'New password',
    show: 'Show password',
    hide: 'Hide password',
    save: 'Set',
    saved: 'Set',
    failed: 'Couldn’t save',
    hint: `Then you can also log in with your email address and password, next to the link by email. At least ${MIN} characters.`,
  },
)

/** Set or change the password, for signing in without waiting for an email */
export default function PasswordForm({ email }: { email: string }) {
  const t = useT(m)
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [error, setError] = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setState('saving')
    setError(null)
    try {
      await api('/api/me/password', { method: 'POST', body: { password } })
      setPassword('')
      setState('saved')
    } catch (err) {
      setError(errorText(err, t.failed))
      setState('idle')
    }
  }

  return (
    <form onSubmit={save}>
      {/* For the browser's password manager: which account this password is for */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <label htmlFor="new-password" className="mb-1 block text-sm font-medium">
        {t.label}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            id="new-password"
            type={visible ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setState('idle')
            }}
            placeholder={t.placeholder}
            autoComplete="new-password"
            minLength={MIN}
            maxLength={72}
            className="input w-full pr-11"
          />
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? t.hide : t.show}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        <Button type="submit" size="lg" disabled={password.length < MIN || state === 'saving'} className="px-4">
          {state === 'saving' ? <Loader2 className="animate-spin" /> : state === 'saved' ? <Check /> : null}
          {state === 'saved' ? t.saved : t.save}
        </Button>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">{t.hint}</p>
      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
    </form>
  )
}
