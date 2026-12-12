'use client'

import NextLink from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, Link2, Loader2, RefreshCw, Share2, X } from 'lucide-react'
import { Button } from '../../ui/Button'
import Alert from '../../ui/Alert'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../../i18n/LocaleProvider'

const m = messages(
  {
    error: 'Er ging iets mis',
    confirmNewLink: 'Een nieuwe link maken? De oude link werkt dan niet meer; wie al meedoet blijft.',
    confirmRemove: (name: string) => `${name} niet meer laten meebeheren? De boeken die ${name} toevoegde blijven staan.`,
    shareTitle: 'Beheer mijn boekenlijst mee',
    together: 'Samen',
    tipsWelcome: 'Tips welkom: iedereen mag boeken toevoegen',
    tipsExample: 'Bijvoorbeeld “Wat moet ik lezen over klimaat?”. Wie de lijst ziet en inlogt kan een boek toevoegen, met de naam erbij. Jij (en wie meebeheert) kunt alles weghalen, anderen alleen hun eigen boeken.',
    keepTogether: 'Samen beheren',
    keepTogetherHint: 'Wie de uitnodigingslink opent en meedoet, kan boeken toevoegen en weghalen. De naam en instellingen blijven van jou.',
    copied: 'Gekopieerd',
    sendLink: 'Stuur de link',
    newLink: 'Nieuwe link',
    stopLink: 'Link uitzetten',
    makeInvite: 'Maak een uitnodigingslink',
    removeMember: (name: string) => `${name} weghalen`,
    remove: 'Weghalen',
  },
  {
    error: 'Something went wrong',
    confirmNewLink: 'Make a new link? The old link will stop working; people who already joined stay.',
    confirmRemove: (name: string) => `Stop ${name} keeping this list with you? The books ${name} added will stay on it.`,
    shareTitle: 'Help me keep my book list',
    together: 'Together',
    tipsWelcome: 'Tips welcome: anyone may add books',
    tipsExample: 'For example “What should I read about the climate?”. Anyone who sees the list and logs in can add a book, with their name next to it. You (and whoever keeps it with you) can remove anything, others only their own books.',
    keepTogether: 'Manage together',
    keepTogetherHint: 'Anyone who opens the invitation link and joins can add and remove books. The name and settings stay yours.',
    copied: 'Copied',
    sendLink: 'Send the link',
    newLink: 'New link',
    stopLink: 'Turn link off',
    makeInvite: 'Make an invitation link',
    removeMember: (name: string) => `Remove ${name}`,
    remove: 'Remove',
  },
)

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
  const t = useT(m)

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
      setError(errorText(err, t.error))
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
      if (token && !confirm(t.confirmNewLink)) return
      setToken((await api<{ token: string }>(`/api/lists/${slug}/invite`, { method: 'POST' })).token)
    })

  const stopInvite = () =>
    act('stop', async () => {
      await api(`/api/lists/${slug}/invite`, { method: 'DELETE' })
      setToken(null)
    })

  const removeMember = (m: Member) =>
    act(m.userId, async () => {
      if (!confirm(t.confirmRemove(m.name))) return
      await api(`/api/lists/${slug}/members/${m.userId}`, { method: 'DELETE' })
    })

  async function share() {
    if (!inviteUrl) return
    if (navigator.share) {
      try {
        await navigator.share({ title: t.shareTitle, url: inviteUrl })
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
      <h2 className="section-title">{t.together}</h2>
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
          <span className="font-medium">{t.tipsWelcome}</span>
          <span className="block text-muted-foreground">
            {t.tipsExample}
          </span>
        </span>
      </label>

      <div className="rounded-lg border bg-card p-3">
        <p className="text-sm font-medium">{t.keepTogether}</p>
        <p className="text-sm text-muted-foreground">
          {t.keepTogetherHint}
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
                {copied ? t.copied : t.sendLink}
              </Button>
              <Button size="sm" variant="ghost" onClick={newInvite} disabled={!!busy}>
                {busy === 'invite' ? <Loader2 className="animate-spin" /> : <RefreshCw />} {t.newLink}
              </Button>
              <Button size="sm" variant="ghost" onClick={stopInvite} disabled={!!busy}>
                {t.stopLink}
              </Button>
            </div>
          </div>
        ) : (
          <Button size="sm" variant="outline" className="mt-3" onClick={newInvite} disabled={!!busy}>
            {busy === 'invite' ? <Loader2 className="animate-spin" /> : <Link2 />} {t.makeInvite}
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
                  aria-label={t.removeMember(m.name)}
                  title={t.remove}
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
