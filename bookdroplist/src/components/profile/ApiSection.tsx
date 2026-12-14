'use client'

import { useState, type FormEvent } from 'react'
import { Check, Copy, KeyRound, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useLocale, useT } from '../i18n/LocaleProvider'
import CopyBlock from './CopyBlock'

export interface ApiToken {
  id: string
  name: string
  prefix: string
  createdAt: string
  lastUsedAt: string | null
}

const m = messages(
  {
    title: 'API & CLI',
    intro: 'Laat je eigen AI-agent of een script je lijsten bijhouden met de Leesplank-CLI. Alles wat je op de site kunt, werkt daar ook.',
    notReady: 'API-tokens zijn nog niet actief op deze server. Je agent kan wel inloggen met een link in je mail (zie de handleiding).',
    namePlaceholder: 'Naam, bijv. Claude',
    name: 'Naam van het token',
    defaultName: 'Mijn agent',
    create: 'Token maken',
    createFailed: 'Het token maken lukte niet',
    copyNow: 'Kopieer je token nu. Je ziet het hierna niet meer.',
    keepSecret: 'Iedereen met dit token kan je account gebruiken. Houd het geheim, en trek het hier in als het uitlekt.',
    none: 'Nog geen tokens.',
    created: (d: string): string => `gemaakt ${d}`,
    lastUsed: (d: string): string => `laatst gebruikt ${d}`,
    neverUsed: 'nooit gebruikt',
    revoke: 'Intrekken',
    revokeQuestion: (name: string): string => `"${name}" intrekken? Agents en scripts met dit token stoppen meteen. Dat kan niet ongedaan worden.`,
    cancel: 'Annuleer',
    revokeFailed: 'Intrekken lukte niet',
    agentTitle: 'Instructies voor je agent',
    agentHint: 'Plak dit in je agent (Claude, ChatGPT, een script…) en geef hem je token op een veilige manier, bijvoorbeeld als de omgevingsvariabele LEESPLANK_TOKEN.',
    copyInstructions: 'Kopieer instructies',
    copied: 'Gekopieerd',
    guide: 'Volledige handleiding',
    skill: 'Als skill (SKILL.md)',
    downloadCli: 'Download de CLI',
  },
  {
    title: 'API & CLI',
    intro: 'Let your own AI agent or a script keep your lists with the Leesplank command-line tool. Everything you can do on the site works there too.',
    notReady: 'API tokens are not active on this server yet. Your agent can log in with a link in your email instead (see the guide).',
    namePlaceholder: 'Name, e.g. Claude',
    name: 'Token name',
    defaultName: 'My agent',
    create: 'Create token',
    createFailed: "Couldn't create a token",
    copyNow: 'Copy your token now. You will not see it again.',
    keepSecret: 'Anyone with this token can use your account. Keep it secret, and revoke it here if it leaks.',
    none: 'No tokens yet.',
    created: (d: string): string => `created ${d}`,
    lastUsed: (d: string): string => `last used ${d}`,
    neverUsed: 'never used',
    revoke: 'Revoke',
    revokeQuestion: (name: string): string => `Revoke "${name}"? Agents and scripts using this token stop working right away. This cannot be undone.`,
    cancel: 'Cancel',
    revokeFailed: "Couldn't revoke the token",
    agentTitle: 'Instructions for your agent',
    agentHint: 'Paste this into your agent (Claude, ChatGPT, a script…) and give it your token in a safe way, for example as the LEESPLANK_TOKEN environment variable.',
    copyInstructions: 'Copy instructions',
    copied: 'Copied',
    guide: 'Full guide',
    skill: 'As a skill (SKILL.md)',
    downloadCli: 'Download the CLI',
  },
)

/** Profile section where you make and revoke API tokens for the CLI and your own agent */
export default function ApiSection({ initialTokens, ready, instructions }: { initialTokens: ApiToken[]; ready: boolean; instructions: string }) {
  const t = useT(m)
  const locale = useLocale()
  const [tokens, setTokens] = useState(initialTokens)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [revoking, setRevoking] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const date = (value: string) => new Date(value).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })

  async function create(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const made = await api<{ id: string; token: string; prefix: string }>('/api/me/tokens', {
        method: 'POST',
        body: { name: name.trim() || t.defaultName },
      })
      setFresh(made.token)
      setName('')
      setTokens((prev) => [{ id: made.id, name: name.trim() || t.defaultName, prefix: made.prefix, createdAt: new Date().toISOString(), lastUsedAt: null }, ...prev])
    } catch (err) {
      setError(errorText(err, t.createFailed))
    } finally {
      setBusy(false)
    }
  }

  async function revoke(id: string) {
    setError(null)
    try {
      await api(`/api/me/tokens/${id}`, { method: 'DELETE' })
      setTokens((prev) => prev.filter((x) => x.id !== id))
      setRevoking(null)
      setFresh(null)
    } catch (err) {
      setError(errorText(err, t.revokeFailed))
    }
  }

  async function copyInstructions() {
    await navigator.clipboard.writeText(instructions)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const link = 'text-sm font-medium text-primary underline-offset-4 hover:underline'

  return (
    <div id="api" className="scroll-mt-24">
      <h2 className="font-medium">{t.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t.intro}</p>

      {ready ? (
        <form onSubmit={create} className="mt-4 flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.namePlaceholder}
            aria-label={t.name}
            maxLength={60}
            className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/30"
          />
          <Button type="submit" size="lg" disabled={busy} className="shrink-0 px-4">
            {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} {t.create}
          </Button>
        </form>
      ) : (
        <p className="mt-4 rounded-lg bg-muted p-3 text-sm text-muted-foreground">{t.notReady}</p>
      )}

      {fresh && (
        <div className="mt-3 space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3">
          <p className="text-sm font-medium">{t.copyNow}</p>
          <CopyBlock text={fresh} className="bg-background" />
          <p className="text-xs text-muted-foreground">{t.keepSecret}</p>
        </div>
      )}

      {error && <p className="mt-2 text-sm text-destructive">{error}</p>}

      <div className="mt-4 divide-y divide-border border-y border-border">
        {tokens.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">{t.none}</p>
        ) : (
          tokens.map((token) => (
            <div key={token.id} className="py-3">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate">{token.name}</p>
                  <p className="text-sm text-muted-foreground">
                    <code>{token.prefix}…</code> · {t.created(date(token.createdAt))} · {token.lastUsedAt ? t.lastUsed(date(token.lastUsedAt)) : t.neverUsed}
                  </p>
                </div>
                {revoking !== token.id && (
                  <button type="button" onClick={() => setRevoking(token.id)} className="shrink-0 text-sm font-medium text-destructive underline-offset-4 hover:underline">
                    {t.revoke}
                  </button>
                )}
              </div>
              {revoking === token.id && (
                <div className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="text-sm">{t.revokeQuestion(token.name)}</p>
                  <div className="mt-3 flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setRevoking(null)}>
                      {t.cancel}
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => revoke(token.id)}>
                      {t.revoke}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="mt-5">
        <p className="font-medium">{t.agentTitle}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t.agentHint}</p>
        <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">{instructions}</pre>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button variant="outline" size="sm" onClick={copyInstructions}>
            {copied ? <Check /> : <Copy />} {copied ? t.copied : t.copyInstructions}
          </Button>
          <a href={`/agent.md?lang=${locale}`} target="_blank" rel="noreferrer" className={link}>
            {t.guide}
          </a>
          <a href={`/agent.md?lang=${locale}&download=1`} download="SKILL.md" className={link}>
            {t.skill}
          </a>
          <a href="/leesplank.mjs" download className={link}>
            {t.downloadCli}
          </a>
        </div>
      </div>
    </div>
  )
}
