import Link from 'next/link'
import { Globe, Plus } from 'lucide-react'
import { db, ensureHandle } from '@/lib/api'
import { getMyLists } from '@/lib/lists'
import type { SessionData } from '@/lib/session'
import ListCard from './ListCard'
import LibraryTabs from './LibraryTabs'
import { LinkButton } from '../ui/Button'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  {
    title: 'Bibliotheek',
    publicPage: 'Je openbare pagina:',
    empty: 'Nog geen lijsten',
    emptyText: 'Maak een foto van je boekenkast, scan barcodes of plak een link naar een lijst.',
    add: 'Boeken toevoegen',
  },
  {
    title: 'Library',
    publicPage: 'Your public page:',
    empty: 'No lists yet',
    emptyText: 'Take a photo of your bookcase, scan barcodes or paste a link to a list.',
    add: 'Add books',
  },
)

/** The signed-in home page: Bibliotheek, tab Mijn lijsten */
export default async function MyLists({ session }: { session: SessionData }) {
  const client = await db()
  const [lists, handle, t] = await Promise.all([
    getMyLists(client, session.userId),
    ensureHandle(client, session.userId, session.email),
    getT(m),
  ])

  return (
    <main className="page-main">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="page-title">{t.title}</h1>
        <LibraryTabs active="mine" mineCount={lists.length} />
      </div>
      {handle && (
        <Link href={`/${handle}`} className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <Globe className="size-4" /> {t.publicPage} /{handle}
        </Link>
      )}

      {lists.length === 0 ? (
        <div className="card mx-auto max-w-md p-8 text-center">
          <p className="font-medium">{t.empty}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t.emptyText}</p>
          <LinkButton href="/nieuw" size="lg" className="mt-5"><Plus /> {t.add}</LinkButton>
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
