import { Lightbulb } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getPublicLists } from '@/lib/lists'
import ListCard from '@/components/lists/ListCard'
import LibraryTabs from '@/components/lists/LibraryTabs'
import type { Metadata } from 'next'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  {
    metaTitle: 'Ontdekken',
    metaDescription: 'Boekenlijsten van anderen: boekenkasten, leeslijsten en tips op Leesplank',
    title: 'Bibliotheek',
    empty: 'Nog geen openbare lijsten. Zet een van je lijsten op je profielpagina en hij verschijnt hier.',
    tips: 'Tips gevraagd',
    tipsText: 'Voeg een boek toe dat je aanraadt.',
    recent: 'Nieuw en bijgewerkt',
  },
  {
    metaTitle: 'Discover',
    metaDescription: 'Other people’s book lists: bookcases, reading lists and tips on Leesplank',
    title: 'Library',
    empty: 'No public lists yet. Put one of your lists on your profile page and it shows up here.',
    tips: 'Tips wanted',
    tipsText: 'Add a book you recommend.',
    recent: 'New and updated',
  },
)

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT(m)
  return { title: t.metaTitle, description: t.metaDescription }
}

/** Bibliotheek, tab Ontdekken: everyone's public lists; those asking for tips first */
export default async function DiscoverPage() {
  const [client, session, t] = await Promise.all([db(), getSession(), getT(m)])
  const lists = await getPublicLists(client, session?.userId ?? null)
  const tips = lists.filter((l) => l.open)
  const rest = lists.filter((l) => !l.open)

  return (
    <main className="page-main">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="page-title">{t.title}</h1>
        {session && <LibraryTabs active="discover" />}
      </div>

      {lists.length === 0 && (
        <div className="card mx-auto max-w-md p-8 text-center text-sm text-muted-foreground">
          {t.empty}
        </div>
      )}

      {tips.length > 0 && (
        <section className="mb-10">
          <h2 className="section-title flex items-center gap-2">
            <Lightbulb className="size-4 text-primary" /> {t.tips}
          </h2>
          <p className="mb-4 text-sm text-muted-foreground">{t.tipsText}</p>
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
          {tips.length > 0 && <h2 className="section-title mb-4">{t.recent}</h2>}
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
