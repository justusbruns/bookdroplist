import { Lightbulb } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getPublicLists } from '@/lib/lists'
import ListCard from '@/components/lists/ListCard'
import LibraryTabs from '@/components/lists/LibraryTabs'

export const metadata = {
  title: 'Ontdekken',
  description: 'Boekenlijsten van anderen: boekenkasten, leeslijsten en tips op Leesplank',
}

/** Bibliotheek, tab Ontdekken: everyone's public lists; those asking for tips first */
export default async function DiscoverPage() {
  const [client, session] = await Promise.all([db(), getSession()])
  const lists = await getPublicLists(client, session?.userId ?? null)
  const tips = lists.filter((l) => l.open)
  const rest = lists.filter((l) => !l.open)

  return (
    <main className="page-main">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="page-title">Bibliotheek</h1>
        {session && <LibraryTabs active="discover" />}
      </div>

      {lists.length === 0 && (
        <div className="card mx-auto max-w-md p-8 text-center text-sm text-muted-foreground">
          Nog geen openbare lijsten. Zet een van je lijsten op je profielpagina en hij verschijnt hier.
        </div>
      )}

      {tips.length > 0 && (
        <section className="mb-10">
          <h2 className="section-title flex items-center gap-2">
            <Lightbulb className="size-4 text-primary" /> Tips gevraagd
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">Voeg een boek toe dat je aanraadt.</p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tips.map((l) => (
              <li key={l.id}>
                <ListCard list={l} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {rest.length > 0 && (
        <section>
          {tips.length > 0 && <h2 className="section-title mb-4">Nieuw en bijgewerkt</h2>}
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((l) => (
              <li key={l.id}>
                <ListCard list={l} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
