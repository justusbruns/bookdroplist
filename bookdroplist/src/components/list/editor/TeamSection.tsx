'use client'

import NextLink from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, Link2, Loader2, RefreshCw, Share2, X } from 'lucide-react'
import { Button } from '../../ui/Button'
import Alert from '../../ui/Alert'
import { api, errorText } from '@/lib/client'

const noSubscribe = () => () => {}

interface Member {
  userId: string
  name: string
  handle: string | null
}

/**
 * Who adds books besides the owner: everyone signed in ("tips welkom"), and
 * the people who keep the list together with the owner, by invite link.
 */
export default function TeamSection({ slug, open: initialOpen, inviteToken, members }: {
  slug: string
  open: boolean
  inviteToken: string | null
  members: Member[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(initialOpen)
  const [token, setToken] = useState(inviteToken)
  const [busy, setBusy] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Browser-only, after hydration: the full address and whether the phone can share
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => null)
  const canShare = useSyncExternalStore(noSubscribe, () => 'share' in navigator, () => false)
  const inviteUrl = token && origin ? `${origin}/mee/${token}` : null

  async function act(what: string, go: () => Promise<void>) {
    setBusy(what)
    setError(null)
    try {
      await go()
      router.refresh()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setBusy(null)
    }
  }

  const toggleOpen = (next: boolean) =>
    act('open', async () => {
      setOpen(next)
      try {
        await api(`/api/lists/${slug}`, { method: 'PATCH', body: { openToAll: next } })
      } catch (err) {
        setOpen(!next)
        throw err
      }
    })

  const newInvite = () =>
    act('invite', async () => {
      if (token && !confirm('Een nieuwe link maken? De oude link werkt dan niet meer; wie al meedoet blijft.')) return
      setToken((await api<{ token: string }>(`/api/lists/${slug}/invite`, { method: 'POST' })).token)
    })

  const stopInvite = () =>
    act('stop', async () => {
      await api(`/api/lists/${slug}/invite`, { method: 'DELETE' })
      setToken(null)
    })

  const removeMember = (m: Member) =>
    act(m.userId, async () => {
      if (!confirm(`${m.name} niet meer laten meebeheren? De boeken die ${m.name} toevoegde blijven staan.`)) return
      await api(`/api/lists/${slug}/members/${m.userId}`, { method: 'DELETE' })
    })

  async function share() {
    if (!inviteUrl) return
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Beheer mijn boekenlijst mee', url: inviteUrl })
        return
      } catch {
        /* cancelled: copy instead */
      }
    }
    await navigator.clipboard.writeText(inviteUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="space-y-4">
      <h2 className="section-title">Samen</h2>
      {error && <Alert onClose={() => setError(null)}>{error}</Alert>}

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-3">
        <input
          type="checkbox"
          checked={open}
          disabled={busy === 'open'}
          onChange={(e) => toggleOpen(e.target.checked)}
          className="mt-0.5 size-5 accent-primary"
        />
        <span className="text-sm">
          <span className="font-medium">Tips welkom: iedereen mag boeken toevoegen</span>
          <span className="block text-muted-foreground">
            Bijvoorbeeld &ldquo;Wat moet ik lezen over klimaat?&rdquo;. Wie de lijst ziet en inlogt kan een boek toevoegen, met de naam
            erbij. Jij (en wie meebeheert) kunt alles weghalen, anderen alleen hun eigen boeken.
          </span>
        </span>
      </label>

      <div className="rounded-lg border bg-card p-3">
        <p className="text-sm font-medium">Samen beheren</p>
        <p className="text-sm text-muted-foreground">
          Wie de uitnodigingslink opent en meedoet, kan boeken toevoegen en weghalen. De naam en instellingen blijven van jou.
        </p>

        {token ? (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm">
              <Link2 className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">
                {inviteUrl ?? `/mee/${token}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={share}>
                {copied ? <Check /> : canShare ? <Share2 /> : <Copy />}
                {copied ? 'Gekopieerd' : 'Stuur de link'}
              </Button>
              <Button size="sm" variant="ghost" onClick={newInvite} disabled={!!busy}>
                {busy === 'invite' ? <Loader2 className="animate-spin" /> : <RefreshCw />} Nieuwe link
              </Button>
              <Button size="sm" variant="ghost" onClick={stopInvite} disabled={!!busy}>
                Link uitzetten
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="outline" className="mt-3" onClick={newInvite} disabled={!!busy}>
            {busy === 'invite' ? <Loader2 className="animate-spin" /> : <Link2 />} Maak een uitnodigingslink
          </Button>
        )}

        {members.length > 0 && (
          <ul className="mt-4 divide-y border-t">
            {members.map((m) => (
              <li key={m.userId} className="flex items-center gap-2 py-2 text-sm">
                {m.handle ? (
                  <NextLink href={`/${m.handle}`} className="flex-1 hover:text-primary hover:underline">
                    {m.name}
                  </NextLink>
                ) : (
                  <span className="flex-1">{m.name}</span>
                )}
                <button
                  type="button"
                  onClick={() => removeMember(m)}
                  disabled={!!busy}
                  aria-label={`${m.name} weghalen`}
                  title="Weghalen"
                  className="grid size-8 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {busy === m.userId ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
