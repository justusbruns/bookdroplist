'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, Loader2, Share2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    saveFailed: 'Opslaan lukte niet',
    title: 'Openbare pagina',
    intro: 'Eén link naar de lijsten die je wilt laten zien.',
    address: 'Adres',
    change: 'Wijzig',
    create: 'Maak aan',
    view: 'Bekijk je pagina',
    copied: 'Gekopieerd',
    share: 'Delen',
    onPage: 'Op je pagina',
  },
  {
    saveFailed: 'Couldn’t save',
    title: 'Public page',
    intro: 'One link to the lists you want to show.',
    address: 'Address',
    change: 'Change',
    create: 'Create',
    view: 'View your page',
    copied: 'Copied',
    share: 'Share',
    onPage: 'On your page',
  },
)

interface ListToggle {
  slug: string
  title: string
  isPublic: boolean
}

/**
 * Your public page, leesplank/<handle>: pick the address, then tick which
 * lists show on it. Each tick saves at once.
 */
export default function PublicPage({
  initialHandle,
  suggestion,
  lists,
}: {
  initialHandle: string | null
  suggestion: string
  lists: ListToggle[]
}) {
  const t = useT(m)
  const router = useRouter()
  const [handle, setHandle] = useState(initialHandle ?? suggestion)
  const [saved, setSaved] = useState(initialHandle)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [publicLists, setPublicLists] = useState(() => new Set(lists.filter((l) => l.isPublic).map((l) => l.slug)))
  const [copied, setCopied] = useState(false)

  const clean = handle.trim().toLowerCase()
  const url = saved && typeof window !== 'undefined' ? `${window.location.origin}/${saved}` : saved ? `/${saved}` : null

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api<{ handle: string | null }>('/api/me/profile', { method: 'PATCH', body: { handle: clean } })
      setSaved(res.handle)
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.saveFailed))
    } finally {
      setBusy(false)
    }
  }

  async function toggle(slug: string, on: boolean) {
    setPublicLists((prev) => {
      const next = new Set(prev)
      if (on) next.add(slug)
      else next.delete(slug)
      return next
    })
    try {
      await api(`/api/lists/${slug}`, { method: 'PATCH', body: { isPublic: on } })
    } catch (err) {
      setError(errorText(err, t.saveFailed))
      setPublicLists((prev) => {
        const next = new Set(prev)
        if (on) next.delete(slug)
        else next.add(slug)
        return next
      })
    }
  }

  async function share() {
    if (!url) return
    if (navigator.share) {
      await navigator.share({ url }).catch(() => {})
    } else {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div>
      <h2 className="font-medium">{t.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t.intro}</p>

      <form onSubmit={save} className="mt-4">
        <label htmlFor="handle" className="mb-1 block text-sm font-medium">
          {t.address}
        </label>
        <div className="flex gap-2">
          <div className="flex min-w-0 flex-1 items-center rounded-md border border-input bg-background focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30">
            <span className="pl-3 text-base text-muted-foreground">/</span>
            <input
              id="handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={30}
              className="h-11 min-w-0 flex-1 bg-transparent pr-3 text-base outline-none"
            />
          </div>
          <Button type="submit" size="lg" disabled={busy || clean === (saved ?? '') || clean.length < 2} className="shrink-0 px-4">
            {busy && <Loader2 className="animate-spin" />} {saved ? t.change : t.create}
          </Button>
        </div>
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </form>

      {url && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/${saved}`} className="inline-flex h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <ExternalLink className="size-4" /> {t.view}
          </Link>
          <button type="button" onClick={share} className="inline-flex h-10 items-center gap-1.5 px-2 text-sm font-medium text-primary hover:underline">
            {copied ? <Check className="size-4" /> : <Share2 className="size-4" />} {copied ? t.copied : t.share}
          </button>
        </div>
      )}

      {saved && lists.length > 0 && (
        <fieldset className="mt-4">
          <legend className="mb-2 text-sm font-medium">{t.onPage}</legend>
          <ul className="divide-y rounded-lg border">
            {lists.map((l) => (
              <li key={l.slug}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3">
                  <input
                    type="checkbox"
                    checked={publicLists.has(l.slug)}
                    onChange={(e) => toggle(l.slug, e.target.checked)}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <span className="line-clamp-1 text-sm">{l.title}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </div>
  )
}
