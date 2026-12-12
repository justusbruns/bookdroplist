import { Camera } from 'lucide-react'
import { db } from '@/lib/api'
import { getMyLists } from '@/lib/lists'
import type { SessionData } from '@/lib/session'
import ListCard from './ListCard'
import { LinkButton, buttonClass } from '../ui/Button'
import PhotoButton from '../flow/PhotoButton'

/** The signed-in home page: my lists */
export default async function MyLists({ session }: { session: SessionData }) {
  const client = await db()
  const lists = await getMyLists(client, session.userId)

  return (
    <main className="page-main">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Mijn lijsten</h1>
          <p className="page-subtitle">{session.email}</p>
        </div>
        <LinkButton href="/nieuw" className="hidden sm:inline-flex"><Camera /> Nieuwe lijst</LinkButton>
      </div>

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
