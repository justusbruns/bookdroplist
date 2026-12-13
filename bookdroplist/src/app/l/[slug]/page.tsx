import type { Metadata } from 'next'
import { cache } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink, Lightbulb, MapPin, Pencil, PartyPopper, Plus } from 'lucide-react'
import { after } from 'next/server'
import { db } from '@/lib/api'
import { fillCovers, verifyEntries } from '@/lib/enrich'
import { getSession } from '@/lib/session'
import { describeList, getList, readablePath } from '@/lib/lists'
import { bookCount, hostOf } from '@/lib/text'
import { timeAgo } from '@/lib/time'
import ShareList from '@/components/list/ShareList'
import SaveListButton from '@/components/list/SaveListButton'
import PrintList from '@/components/list/PrintList'
import QRCode from 'qrcode'
import { siteOrigin } from '@/lib/site'
import ListBooks from '@/components/list/ListBooks'
import LeaveButton from '@/components/list/LeaveButton'
import { LinkButton } from '@/components/ui/Button'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'

const m = messages(
  {
    notFound: 'Lijst niet gevonden',
    online: 'Je lijst staat online.',
    onlineHint: 'Deel de link. Via Bewerk zet je hem op je profielpagina, nodig je mensen uit of vraag je om tips.',
    edit: 'Bewerk',
    by: 'van',
    and: ' en ',
    moreSources: (n: number) => `en nog ${n} andere bronnen`,
    neighbourhood: (name: string) => `Buurt ${name}`,
    updated: (when: string) => `Bijgewerkt ${when}`,
    add: 'Toevoegen',
    tipsWelcome: 'Tips welkom',
    tipsHint: 'Iedereen met een account mag boeken aan deze lijst toevoegen. Je naam staat erbij.',
    addBook: 'Voeg een boek toe',
    logInToAdd: 'Log in om toe te voegen',
    empty: 'Deze lijst is nog leeg.',
  },
  {
    notFound: 'List not found',
    online: 'Your list is online.',
    onlineHint: 'Share the link. Under Edit you can put it on your profile page, invite people or ask for tips.',
    edit: 'Edit',
    by: 'by',
    and: ' and ',
    moreSources: (n: number) => `and ${n} other ${n === 1 ? 'source' : 'sources'}`,
    neighbourhood: (name: string) => `Near ${name}`,
    updated: (when: string) => `Updated ${when}`,
    add: 'Add',
    tipsWelcome: 'Tips welcome',
    tipsHint: 'Anyone with an account may add books to this list. Your name is shown next to it.',
    addBook: 'Add a book',
    logInToAdd: 'Log in to add',
    empty: 'This list is still empty.',
  },
)

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ nieuw?: string }> }

// cache(): generateMetadata and the page share one database round
const load = cache(async function load(slug: string) {
  const sessionPromise = getSession()
  const client = await db()
  const [list, session] = await Promise.all([getList(client, slug, sessionPromise.then((s) => s?.userId ?? null)), sessionPromise])
  // Once the page is sent; saving needs a signed-in user (upsert_work)
  if (list && session) {
    // Who keeps the list: books never found are checked for misreads (and
    // covers). Anyone else signed in: missing covers are looked for.
    if (list.canManage) after(() => verifyEntries(client, list.id, list.entries))
    else {
      const missing = list.entries.filter((e) => !e.coverUrl).map((e) => e.bookId)
      if (missing.length) after(() => fillCovers(client, missing))
    }
  }
  const readable = list ? await readablePath(client, list) : null
  return { list, signedIn: !!session, readable }
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const [{ list, readable }, locale] = await Promise.all([load(slug), getLocale()])
  if (!list) return { title: m[locale].notFound }
  const description = describeList(list, locale)
  return {
    title: list.title,
    description,
    alternates: { canonical: readable ?? `/l/${list.slug}` },
    openGraph: { title: list.title, description, images: [`/l/${list.slug}/opengraph-image`] },
  }
}

export default async function ListPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { nieuw } = await searchParams
  const { list, signedIn, readable } = await load(slug)
  if (!list) notFound()
  const [locale, origin] = await Promise.all([getLocale(), siteOrigin()])
  const t = m[locale]
  // Signed in: add straight away. Not signed in on an open list: sign in first, /nieuw sends there.
  const canAdd = list.canManage || list.open
  const isMember = list.canManage && !list.isOwner

  const path = `/l/${list.slug}`
  const updated = timeAgo(list.updatedAt ?? list.createdAt, locale)
  // The shortest address that always works: readable for a public list, else the code
  const shareUrl = `${origin}${readable ?? path}`
  const qrSvg = await QRCode.toString(shareUrl, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
  const share = {
    url: shareUrl,
    title: list.title,
    description: list.description,
    books: list.entries.map((e) => ({ title: e.title, author: e.author, year: e.year })),
    qrSvg,
    hintShorter: list.isOwner && !readable,
  }

  return (
    <main className="page-main">
      <PrintList title={list.title} description={list.description} books={share.books} url={shareUrl} qrSvg={qrSvg} />
      <div className="print:hidden">
      {nieuw && list.isOwner && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-primary/20 bg-secondary p-4 sm:flex-row sm:items-center">
          <PartyPopper className="size-6 shrink-0 text-primary" />
          <div className="flex-1 text-sm">
            <p className="font-medium">{t.online}</p>
            <p className="text-foreground/70">{t.onlineHint}</p>
          </div>
          <div className="flex gap-2">
            <LinkButton href={`${path}/bewerk`} variant="outline" size="sm">{t.edit}</LinkButton>
            <ShareList {...share} size="sm" variant="default" />
          </div>
        </div>
      )}

      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">{list.title}</h1>
          {list.team.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              {t.by}{' '}
              {list.team.map((m, i) => (
                <span key={m.userId}>
                  {i > 0 && (i === list.team.length - 1 ? t.and : ', ')}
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
                      {source.title && `· ${hostOf(source.url)} `}· {bookCount(source.count, locale)}
                    </span>
                  </a>
                </li>
              ))}
              {list.sources.length > 5 && <li className="pl-5">{t.moreSources(list.sources.length - 5)}</li>}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span>{bookCount(list.entries.length, locale)}</span>
            {list.locationName && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5" />
                {list.locationKind === 'private' ? t.neighbourhood(list.locationName) : list.locationName}
              </span>
            )}
            {updated && <span>{t.updated(updated)}</span>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {canAdd && <LinkButton href={`/nieuw?naar=${list.slug}`}><Plus /> {t.add}</LinkButton>}
          {list.isOwner && <LinkButton href={`${path}/bewerk`} variant="outline"><Pencil /> {t.edit}</LinkButton>}
          <ShareList {...share} />
          {!list.canManage && (
            <SaveListButton bookIds={list.entries.map((e) => e.bookId)} slug={list.slug} title={list.title} signedIn={signedIn} />
          )}
          {isMember && <LeaveButton slug={list.slug} />}
        </div>
      </header>

      {list.open && !list.canManage && (
        <div className="mb-8 flex flex-col gap-3 rounded-xl border border-primary/20 bg-secondary p-4 sm:flex-row sm:items-center">
          <Lightbulb className="size-6 shrink-0 text-primary" />
          <div className="flex-1 text-sm">
            <p className="font-medium">{t.tipsWelcome}</p>
            <p className="text-foreground/70">{t.tipsHint}</p>
          </div>
          <LinkButton href={`/nieuw?naar=${list.slug}`} size="sm">
            <Plus /> {signedIn ? t.addBook : t.logInToAdd}
          </LinkButton>
        </div>
      )}

      {list.entries.length === 0 && !(canAdd && signedIn) ? (
        <div className="card p-10 text-center text-muted-foreground">{t.empty}</div>
      ) : (
        <ListBooks slug={list.slug} entries={list.entries} canAdd={canAdd && signedIn} canManage={list.canManage} signedIn={signedIn} />
      )}
      </div>
    </main>
  )
}
