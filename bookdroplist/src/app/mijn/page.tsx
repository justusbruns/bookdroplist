import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Camera, MapPin, Users } from 'lucide-react'
import { createSupabaseServerClient } from '@/lib/supabase'
import { getSession } from '@/lib/session'
import { getMyLists } from '@/lib/lists'
import { timeAgo } from '@/lib/time'
import BookCover from '@/components/BookCover'
import StatusBadge from '@/components/StatusBadge'
import RequestItem, { type IncomingRequest } from '@/components/RequestItem'
import { LinkButton } from '@/components/ui/Button'

export const metadata = { title: 'Mijn lijsten' }

export default async function MyListsPage() {
  const session = await getSession()
  if (!session) redirect('/inloggen?next=/mijn')
  const db = await createSupabaseServerClient()
  if (!db) throw new Error('Database niet geconfigureerd')

  const [lists, { data }] = await Promise.all([getMyLists(db, session.userId), db.rpc('my_incoming_requests')])
  const requests = (data ?? []) as IncomingRequest[]
  const open = requests.filter((r) => !r.handled_at)

  return (
    <main className="page-main">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Mijn lijsten</h1>
          <p className="page-subtitle">{session.email}</p>
        </div>
        <LinkButton href="/" className="hidden sm:inline-flex"><Camera /> Nieuwe lijst</LinkButton>
      </div>

      {requests.length > 0 && (
        <section className="mb-10">
          <h2 className="section-title">
            Aanvragen {open.length > 0 && <span className="ml-1 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{open.length}</span>}
          </h2>
          <ul className="mt-3 divide-y rounded-lg border bg-card">
            {requests.slice(0, 20).map((r) => <RequestItem key={r.id} r={r} />)}
          </ul>
        </section>
      )}

      {lists.length === 0 ? (
        <div className="card mx-auto max-w-md p-8 text-center">
          <p className="font-medium">Nog geen lijsten</p>
          <p className="mt-1 text-sm text-muted-foreground">Maak een foto van je boekenkast om te beginnen.</p>
          <LinkButton href="/" size="lg" className="mt-5"><Camera /> Foto maken</LinkButton>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((l) => (
            <li key={l.id}>
              <Link href={`/l/${l.slug}`} className="card group block p-4 transition-shadow hover:shadow-md">
                <div className="flex h-24 items-end gap-2 overflow-hidden">
                  {l.covers.length ? (
                    l.covers.map((c, i) => (
                      <BookCover key={i} title={c.title} coverUrl={c.coverUrl} flat className="w-14 shrink-0" />
                    ))
                  ) : (
                    <span className="text-sm text-muted-foreground">Nog leeg</span>
                  )}
                </div>
                <h2 className="mt-4 line-clamp-1 font-serif text-lg font-semibold group-hover:text-primary">{l.title}</h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <StatusBadge status={l.defaultStatus} />
                  <span>{l.bookCount} {l.bookCount === 1 ? 'boek' : 'boeken'}</span>
                  {l.locationName && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{l.locationName}</span>}
                  {l.editMode === 'anyone_with_link' && <Users className="size-3" aria-label="Iedereen kan aanvullen" />}
                </div>
                {l.updatedAt && <p className="mt-2 text-xs text-muted-foreground">Bijgewerkt {timeAgo(l.updatedAt)}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <form action="/api/auth/logout" method="post" className="mt-12 text-center">
        <button className="text-sm text-muted-foreground hover:text-foreground hover:underline">Uitloggen</button>
      </form>
    </main>
  )
}
