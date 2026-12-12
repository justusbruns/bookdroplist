import { redirect } from 'next/navigation'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import ScanFlow, { type TargetList } from '@/components/flow/ScanFlow'

export const metadata = { title: 'Boeken toevoegen' }

export default async function NewListPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const session = await getSession()
  if (!session) {
    // Keep what was asked (a shared link, ?via=…) for after signing in
    const query = new URLSearchParams(
      Object.entries(await searchParams).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])),
    ).toString()
    redirect(`/inloggen?next=${encodeURIComponent(query ? `/nieuw?${query}` : '/nieuw')}`)
  }
  // My lists, newest first: the books can also go onto one of these
  const { data, error } = await (await db())
    .from('lists')
    .select('slug:share_url, title:name')
    .eq('user_id', session.userId)
    .order('updated_at', { ascending: false, nullsFirst: false })
    .returns<TargetList[]>()
  if (error) console.error('My lists for /nieuw failed', error)
  return (
    <main className="page-main">
      <ScanFlow lists={data ?? []} />
    </main>
  )
}
