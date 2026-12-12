import Link from 'next/link'
import { Globe, Plus } from 'lucide-react'
import { db, ensureHandle } from '@/lib/api'
import { getMyLists } from '@/lib/lists'
import type { SessionData } from '@/lib/session'
import ListCard from './ListCard'
import LibraryTabs from './LibraryTabs'
import { LinkButton } from '../ui/Button'

/** The signed-in home page: Bibliotheek, tab Mijn lijsten */
export default async function MyLists({ session }: { session: SessionData }) {
  const client = await db()
  const [lists, handle] = await Promise.all([
    getMyLists(client, session.userId),
    ensureHandle(client, session.userId, session.email),
  ])

  return (
    <main className="page-main">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="page-title">Bibliotheek</h1>
        <LibraryTabs active="mine" mineCount={lists.length} />
      </div>
      {handle && (
        <Link href={`/${handle}`} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <Globe className="size-4" /> Je openbare pagina: /{handle}
        </Link>
      )}

      {lists.length === 0 ? (
        <div className="card mx-auto max-w-md p-8 text-center">
          <p className="font-medium">Nog geen lijsten</p>
          <p className="mt-1 text-sm text-muted-foreground">Maak een foto van je boekenkast, scan barcodes of plak een link naar een lijst.</p>
          <LinkButton href="/nieuw" size="lg" className="mt-5"><Plus /> Boeken toevoegen</LinkButton>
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
