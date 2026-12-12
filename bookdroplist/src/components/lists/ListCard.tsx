import Link from 'next/link'
import { Globe, Lightbulb, MapPin, Users } from 'lucide-react'
import BookCover from '../BookCover'
import type { ListSummary } from '@/lib/lists'
import { bookCount } from '@/lib/text'
import { timeAgo } from '@/lib/time'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'

const m = messages(
  {
    empty: 'Nog leeg',
    by: 'van',
    onProfile: 'Op je profielpagina',
    tipsWelcome: 'Tips welkom',
    shared: 'Samen',
    updated: (ago: string | null) => `Bijgewerkt ${ago}`,
  },
  {
    empty: 'Still empty',
    by: 'by',
    onProfile: 'On your profile page',
    tipsWelcome: 'Tips welcome',
    shared: 'Shared',
    updated: (ago: string | null) => `Updated ${ago}`,
  },
)

/** A list as a card: a row of covers, name, short description and count */
export default async function ListCard({ list: l, mine = false }: { list: ListSummary; mine?: boolean }) {
  const locale = await getLocale()
  const t = m[locale]
  return (
    <div className="card group relative p-4 transition-shadow focus-within:shadow-md hover:shadow-md">
      <div className="flex h-24 items-end gap-2 overflow-hidden">
        {l.covers.length ? (
          l.covers.map((c, i) => <BookCover key={i} title={c.title} coverUrl={c.coverUrl} flat className="w-14 shrink-0" />)
        ) : (
          <span className="text-sm text-muted-foreground">{t.empty}</span>
        )}
      </div>
      <h2 className="mt-4 line-clamp-1 font-serif text-lg font-semibold group-hover:text-primary">
        {/* Stretched over the whole card, so the owner's name can link elsewhere */}
        <Link href={`/l/${l.slug}`} className="outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-ring">
          {l.title}
        </Link>
      </h2>
      {l.owner && (
        <p className="text-xs text-muted-foreground">
          {t.by}{' '}
          {l.owner.handle ? (
            <Link href={`/${l.owner.handle}`} className="relative z-10 font-medium hover:text-primary hover:underline">
              {l.owner.name}
            </Link>
          ) : (
            l.owner.name
          )}
        </p>
      )}
      {l.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{l.description}</p>}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>{bookCount(l.bookCount, locale)}</span>
        {l.locationName && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" />
            {l.locationName}
          </span>
        )}
        {mine && l.isPublic && <Globe className="size-3" aria-label={t.onProfile} />}
        {l.open && (
          <span className="inline-flex items-center gap-1 text-primary">
            <Lightbulb className="size-3" /> {t.tipsWelcome}
          </span>
        )}
        {mine && l.shared && (
          <span className="inline-flex items-center gap-1">
            <Users className="size-3" /> {t.shared}
          </span>
        )}
      </div>
      {l.updatedAt && <p className="mt-2 text-xs text-muted-foreground">{t.updated(timeAgo(l.updatedAt, locale))}</p>}
    </div>
  )
}
