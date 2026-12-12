import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { MapPin, Pencil, Users, PartyPopper } from 'lucide-react'
import { createSupabaseServerClient } from '@/lib/supabase'
import { getSession } from '@/lib/session'
import { getList } from '@/lib/lists'
import { STATUS_LABEL } from '@/lib/status'
import { timeAgo } from '@/lib/time'
import StatusBadge from '@/components/StatusBadge'
import ShareButton from '@/components/ShareButton'
import ListBooks from '@/components/list/ListBooks'
import { LinkButton } from '@/components/ui/Button'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ nieuw?: string }> }

// cache(): generateMetadata and the page share one database round
const load = cache(async function load(slug: string) {
  const db = await createSupabaseServerClient()
  if (!db) return { list: null, session: null }
  const sessionPromise = getSession()
  const list = await getList(db, slug, sessionPromise.then((s) => s?.userId ?? null))
  return { list, session: await sessionPromise }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const { list } = await load(slug)
  if (!list) return { title: 'Lijst niet gevonden' }
  const description = `${list.entries.length} boeken · ${STATUS_LABEL[list.defaultStatus]}${list.locationName ? ` · ${list.locationName}` : ''}`
  return { title: list.title, description, openGraph: { title: list.title, description } }
}

export default async function ListPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { nieuw } = await searchParams
  const { list, session } = await load(slug)
  if (!list) notFound()

  const path = `/l/${list.slug}`
  const updated = timeAgo(list.updatedAt ?? list.createdAt)

  return (
    <main className="page-main">
      {nieuw && list.isOwner && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-primary/20 bg-secondary p-4 sm:flex-row sm:items-center">
          <PartyPopper className="size-6 shrink-0 text-primary" />
          <div className="flex-1 text-sm">
            <p className="font-medium">Je lijst staat online.</p>
            <p className="text-foreground/70">Deel de link, of voeg een buurt toe zodat mensen je kunnen vinden.</p>
          </div>
          <div className="flex gap-2">
            <LinkButton href={`${path}/bewerk`} variant="outline" size="sm">Buurt toevoegen</LinkButton>
            <ShareButton path={path} title={list.title} size="sm" variant="default" />
          </div>
        </div>
      )}

      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{list.title}</h1>
          {list.description && <p className="page-subtitle max-w-2xl">{list.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <StatusBadge status={list.defaultStatus} />
            <span>{list.entries.length} {list.entries.length === 1 ? 'boek' : 'boeken'}</span>
            {list.locationName && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {list.locationKind === 'private' ? `Buurt ${list.locationName}` : list.locationName}
              </span>
            )}
            {list.editMode === 'anyone_with_link' && (
              <span className="inline-flex items-center gap-1"><Users className="size-3.5" /> Iedereen met de link kan aanvullen</span>
            )}
            {updated && <span>Bijgewerkt {updated}</span>}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {list.canEdit && (
            <LinkButton href={`${path}/bewerk`} variant="outline"><Pencil /> {list.isOwner ? 'Bewerk' : 'Aanvullen'}</LinkButton>
          )}
          <ShareButton path={path} title={list.title} variant={list.isOwner ? 'default' : 'outline'} />
        </div>
      </header>

      {list.entries.length === 0 ? (
        <div className="card p-10 text-center text-muted-foreground">Deze lijst is nog leeg.</div>
      ) : (
        <ListBooks
          entries={list.entries}
          defaultStatus={list.defaultStatus}
          isOwner={list.isOwner}
          signedIn={!!session}
          loginPath={`/inloggen?next=${encodeURIComponent(path)}`}
        />
      )}
    </main>
  )
}
