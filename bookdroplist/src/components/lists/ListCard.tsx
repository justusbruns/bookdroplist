import Link from 'next/link'
import { Globe, MapPin, Users } from 'lucide-react'
import BookCover from '../BookCover'
import StatusBadge from '../StatusBadge'
import type { ListSummary } from '@/lib/lists'
import { bookCount } from '@/lib/text'
import { timeAgo } from '@/lib/time'

/** A list as a card: a row of covers, name, status and count */
export default function ListCard({ list: l, mine = false }: { list: ListSummary; mine?: boolean }) {
  return (
    <Link href={`/l/${l.slug}`} className="card group block p-4 transition-shadow hover:shadow-md">
      <div className="flex h-24 items-end gap-2 overflow-hidden">
        {l.covers.length ? (
          l.covers.map((c, i) => <BookCover key={i} title={c.title} coverUrl={c.coverUrl} flat className="w-14 shrink-0" />)
        ) : (
          <span className="text-sm text-muted-foreground">Nog leeg</span>
        )}
      </div>
      <h2 className="mt-4 line-clamp-1 font-serif text-lg font-semibold group-hover:text-primary">{l.title}</h2>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <StatusBadge status={l.defaultStatus} />
        <span>{bookCount(l.bookCount)}</span>
        {l.locationName && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" />
            {l.locationName}
          </span>
        )}
        {l.editMode === 'anyone_with_link' && <Users className="size-3" aria-label="Iedereen kan aanvullen" />}
        {mine && l.isPublic && <Globe className="size-3" aria-label="Op je profielpagina" />}
      </div>
      {l.updatedAt && <p className="mt-2 text-xs text-muted-foreground">Bijgewerkt {timeAgo(l.updatedAt)}</p>}
    </Link>
  )
}
