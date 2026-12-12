import { Camera } from 'lucide-react'
import { db } from '@/lib/api'
import { getMyLists } from '@/lib/lists'
import type { SessionData } from '@/lib/session'
import type { IncomingRequest } from '@/lib/types'
import ListCard from './ListCard'
import RequestItem from '../RequestItem'
import { LinkButton, buttonClass } from '../ui/Button'
import PhotoButton from '../flow/PhotoButton'

/** The signed-in home page: requests for my books, then my lists */
export default async function MyLists({ session }: { session: SessionData }) {
  const client = await db()
  const [lists, { data }] = await Promise.all([getMyLists(client, session.userId), client.rpc('my_incoming_requests')])
  const requests = (data ?? []) as IncomingRequest[]
  const open = requests.filter((r) => !r.handled_at)

  return (
    <main className="page-main">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Mijn lijsten</h1>
          <p className="page-subtitle">{session.email}</p>
        </div>
        <LinkButton href="/nieuw" className="hidden sm:inline-flex"><Camera /> Nieuwe lijst</LinkButton>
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
          <PhotoButton className={buttonClass('default', 'lg', 'mt-5')}><Camera /> Foto maken</PhotoButton>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((l) => (
            <li key={l.id}>
              <ListCard list={l} mine />
            </li>
          ))}
        </ul>
      )}

    </main>
  )
}
