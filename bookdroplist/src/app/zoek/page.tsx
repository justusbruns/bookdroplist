import SearchPage from '@/components/search/SearchPage'

export const metadata = { title: 'Zoeken in de buurt' }

export default async function ZoekPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  return (
    <main className="page-main">
      <h1 className="page-title">Zoeken in de buurt</h1>
      <p className="page-subtitle">Boeken die je kunt lenen, kopen of ophalen, met de fietstijd erbij.</p>
      <div className="mt-6">
        <SearchPage initialQuery={q ?? ''} />
      </div>
    </main>
  )
}
