import type { Metadata } from 'next'
import { cache } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink, Lightbulb, MapPin, Pencil, PartyPopper, Plus } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { describeList, getList } from '@/lib/lists'
import { bookCount, hostOf } from '@/lib/text'
import { timeAgo } from '@/lib/time'
import ShareButton from '@/components/ShareButton'
import ListBooks from '@/components/list/ListBooks'
import LeaveButton from '@/components/list/LeaveButton'
import { LinkButton } from '@/components/ui/Button'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ nieuw?: string }> }

// cache(): generateMetadata and the page share one database round
const load = cache(async function load(slug: string) {
  const sessionPromise = getSession()
  const client = await db()
  const [list, session] = await Promise.all([getList(client, slug, sessionPromise.then((s) => s?.userId ?? null)), sessionPromise])
  return { list, signedIn: !!session }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const { list } = await load(slug)
  if (!list) return { title: 'Lijst niet gevonden' }
  const description = describeList(list)
  return { title: list.title, description, openGraph: { title: list.title, description } }
}

export default async function ListPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { nieuw } = await searchParams
  const { list, signedIn } = await load(slug)
  if (!list) notFound()
  // Signed in: add straight away. Not signed in on an open list: sign in first, /nieuw sends there.
  const canAdd = list.canManage || list.open
  const isMember = list.canManage && !list.isOwner

  const path = `/l/${list.slug}`
  const updated = timeAgo(list.updatedAt ?? list.createdAt)

  return (
    <main className="page-main">
      {nieuw && list.isOwner && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-primary/20 bg-secondary p-4 sm:flex-row sm:items-center">
          <PartyPopper className="size-6 shrink-0 text-primary" />
          <div className="flex-1 text-sm">
            <p className="font-medium">Je lijst staat online.</p>
            <p className="text-foreground/70">Deel de link. Via Bewerk zet je hem op je profielpagina, nodig je mensen uit of vraag je om tips.</p>
          </div>
          <div className="flex gap-2">
            <LinkButton href={`${path}/bewerk`} variant="outline" size="sm">Bewerk</LinkButton>
            <ShareButton path={path} title={list.title} size="sm" variant="default" />
          </div>
        </div>
      )}

      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{list.title}</h1>
          {list.team.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              van{' '}
              {list.team.map((m, i) => (
                <span key={m.userId}>
                  {i > 0 && (i === list.team.length - 1 ? ' en ' : ', ')}
                  {m.handle ? (
                    <Link href={`/${m.handle}`} className="hover:text-primary hover:underline">{m.name}</Link>
                  ) : (
                    m.name
                  )}
                </span>
              ))}
            </p>
          )}
          {list.description && <p className="page-subtitle max-w-2xl">{list.description}</p>}
          {list.sources.length > 0 && (
            <ul className="mt-2 max-w-2xl space-y-1 text-sm text-muted-foreground">
              {list.sources.slice(0, 5).map((source) => (
                <li key={source.url}>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow ugc"
                    className="flex items-center gap-1.5 hover:text-primary"
                  >
                    <ExternalLink className="size-3.5 shrink-0" />
                    <span className="min-w-0 truncate underline decoration-border underline-offset-2">
                      {source.title ?? hostOf(source.url)}
                    </span>
                    <span className="shrink-0 opacity-70">
                      {source.title && `· ${hostOf(source.url)} `}· {bookCount(source.count)}
                    </span>
                  </a>
                </li>
              ))}
              {list.sources.length > 5 && <li className="pl-5">en nog {list.sources.length - 5} andere bronnen</li>}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span>{bookCount(list.entries.length)}</span>
            {list.locationName && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {list.locationKind === 'private' ? `Buurt ${list.locationName}` : list.locationName}
              </span>
            )}
            {updated && <span>Bijgewerkt {updated}</span>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {canAdd && <LinkButton href={`/nieuw?naar=${list.slug}`}><Plus /> Toevoegen</LinkButton>}
          {list.isOwner && <LinkButton href={`${path}/bewerk`} variant="outline"><Pencil /> Bewerk</LinkButton>}
          <ShareButton path={path} title={list.title} variant="outline" />
          {isMember && <LeaveButton slug={list.slug} />}
        </div>
      </header>

      {list.open && !list.canManage && (
        <div className="mb-8 flex flex-col gap-3 rounded-xl border border-primary/20 bg-secondary p-4 sm:flex-row sm:items-center">
          <Lightbulb className="size-6 shrink-0 text-primary" />
          <div className="flex-1 text-sm">
            <p className="font-medium">Tips welkom</p>
            <p className="text-foreground/70">Iedereen met een account mag boeken aan deze lijst toevoegen. Je naam staat erbij.</p>
          </div>
          <LinkButton href={`/nieuw?naar=${list.slug}`} size="sm">
            <Plus /> {signedIn ? 'Voeg een boek toe' : 'Log in om toe te voegen'}
          </LinkButton>
        </div>
      )}

      {list.entries.length === 0 && !(canAdd && signedIn) ? (
        <div className="card p-10 text-center text-muted-foreground">Deze lijst is nog leeg.</div>
      ) : (
        <ListBooks slug={list.slug} entries={list.entries} canAdd={canAdd && signedIn} canManage={list.canManage} />
      )}
    </main>
  )
}
