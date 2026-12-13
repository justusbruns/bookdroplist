'use client'

import NextLink from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, Link2, Loader2, RefreshCw, Share2, X } from 'lucide-react'
import { Button } from '../../ui/Button'
import { Section, SettingRow, Switch, useSave } from '../../ui/Settings'
import { api } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../../i18n/LocaleProvider'

const m = messages(
  {
    title: 'Wie ziet hem, wie doet mee',
    onProfile: 'Op je profielpagina',
    onProfileHint: 'Uit: alleen wie de link heeft, vindt de lijst.',
    tipsWelcome: 'Tips welkom',
    tipsHint: 'Iedereen die inlogt mag een boek toevoegen. Jij kunt alles weghalen.',
    together: 'Samen beheren',
    togetherHint: 'Wie de uitnodigingslink opent, kan boeken toevoegen en weghalen.',
    confirmNewLink: 'Een nieuwe link maken? De oude link werkt dan niet meer; wie al meedoet blijft.',
    confirmRemove: (name: string) => `${name} niet meer laten meebeheren? De boeken die ${name} toevoegde blijven staan.`,
    shareTitle: 'Beheer mijn boekenlijst mee',
    copied: 'Gekopieerd',
    sendLink: 'Stuur de link',
    newLink: 'Nieuwe link',
    stopLink: 'Link uitzetten',
    removeMember: (name: string) => `${name} weghalen`,
    joined: 'Doen mee',
  },
  {
    title: 'Who sees it, who joins in',
    onProfile: 'On your profile page',
    onProfileHint: 'Off: only people with the link can find the list.',
    tipsWelcome: 'Tips welcome',
    tipsHint: 'Anyone who logs in may add a book. You can remove anything.',
    together: 'Keep it together',
    togetherHint: 'Whoever opens the invitation link can add and remove books.',
    confirmNewLink: 'Make a new link? The old link will stop working; people who already joined stay.',
    confirmRemove: (name: string) => `Stop ${name} keeping this list with you? The books ${name} added will stay on it.`,
    shareTitle: 'Help me keep my book list',
    copied: 'Copied',
    sendLink: 'Send the link',
    newLink: 'New link',
    stopLink: 'Turn link off',
    removeMember: (name: string) => `Remove ${name}`,
    joined: 'Joined',
  },
)

const noSubscribe = () => () => {}

interface Member {
  userId: string
  name: string
  handle: string | null
}

/**
 * Who sees the list and who adds to it: on the profile page or not, tips
 * from everyone signed in, and people who keep it together, by invite link.
 */
export default function TeamSection({ slug, isPublic: initialPublic, open: initialOpen, inviteToken, members }: {
  slug: string
  isPublic: boolean
  open: boolean
  inviteToken: string | null
  members: Member[]
}) {
  const router = useRouter()
  const t = useT(m)
  const { state, run } = useSave()
  const [isPublic, setIsPublic] = useState(initialPublic)
  const [open, setOpen] = useState(initialOpen)
  const [token, setToken] = useState(inviteToken)
  const [busy, setBusy] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // Browser-only, after hydration: the full address and whether the phone can share
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => null)
  const canShare = useSyncExternalStore(noSubscribe, () => 'share' in navigator, () => false)
  const inviteUrl = token && origin ? `${origin}/mee/${token}` : null

  async function act(what: string, go: () => Promise<unknown>) {
    setBusy(what)
    const ok = await run(async () => {
      await go()
      return true
    })
    setBusy(null)
    if (ok) router.refresh()
  }

  // A switch flips at once and flips back when saving fails
  function toggle(field: 'isPublic' | 'openToAll', next: boolean, set: (v: boolean) => void) {
    set(next)
    act(field, async () => {
      try {
        await api(`/api/lists/${slug}`, { method: 'PATCH', body: { [field]: next } })
      } catch (err) {
        set(!next)
        throw err
      }
    })
  }

  const together = (on: boolean) => {
    if (on) act('invite', async () => setToken((await api<{ token: string }>(`/api/lists/${slug}/invite`, { method: 'POST' })).token))
    else
      act('invite', async () => {
        await api(`/api/lists/${slug}/invite`, { method: 'DELETE' })
        setToken(null)
      })
  }

  const newInvite = () => {
    if (!confirm(t.confirmNewLink)) return
    act('new', async () => setToken((await api<{ token: string }>(`/api/lists/${slug}/invite`, { method: 'POST' })).token))
  }

  const removeMember = (member: Member) => {
    if (!confirm(t.confirmRemove(member.name))) return
    act(member.userId, () => api(`/api/lists/${slug}/members/${member.userId}`, { method: 'DELETE' }))
  }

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
    <Section title={t.title} state={state}>
      <SettingRow
        htmlFor="on-profile"
        label={t.onProfile}
        hint={t.onProfileHint}
        control={<Switch id="on-profile" checked={isPublic} disabled={busy === 'isPublic'} onChange={(v) => toggle('isPublic', v, setIsPublic)} />}
      />
      <SettingRow
        htmlFor="tips"
        label={t.tipsWelcome}
        hint={t.tipsHint}
        control={<Switch id="tips" checked={open} disabled={busy === 'openToAll'} onChange={(v) => toggle('openToAll', v, setOpen)} />}
      />
      <SettingRow
        htmlFor="together"
        label={t.together}
        hint={t.togetherHint}
        control={<Switch id="together" checked={!!token} disabled={busy === 'invite'} onChange={together} />}
      >
        {token && (
          <div className="mt-3 space-y-2">
            <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
              <Link2 className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{inviteUrl ?? `/mee/${token}`}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={share}>
                {copied ? <Check /> : canShare ? <Share2 /> : <Copy />}
                {copied ? t.copied : t.sendLink}
              </Button>
              <Button size="sm" variant="outline" onClick={newInvite} disabled={!!busy}>
                {busy === 'new' ? <Loader2 className="animate-spin" /> : <RefreshCw />} {t.newLink}
              </Button>
            </div>
          </div>
        )}
      </SettingRow>
      {members.length > 0 && <p className="bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground">{t.joined}</p>}
      {members.map((member) => (
        <div key={member.userId} className="flex min-h-12 items-center gap-2 px-4 py-2 text-sm">
          {member.handle ? (
            <NextLink href={`/${member.handle}`} className="flex-1 font-medium hover:text-primary hover:underline">
              {member.name}
            </NextLink>
          ) : (
            <span className="flex-1 font-medium">{member.name}</span>
          )}
          <button
            type="button"
            onClick={() => removeMember(member)}
            disabled={!!busy}
            aria-label={t.removeMember(member.name)}
            title={t.removeMember(member.name)}
            className="grid size-8 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {busy === member.userId ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
          </button>
        </div>
      ))}
    </Section>
  )
}
