import { redirect } from 'next/navigation'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import ScanFlow, { type TargetList } from '@/components/flow/ScanFlow'

export const metadata = { title: 'Boeken toevoegen' }

export default async function NewListPage() {
  const session = await getSession()
  if (!session) redirect('/inloggen?next=/nieuw')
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
