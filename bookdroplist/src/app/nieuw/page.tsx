import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import ScanFlow from '@/components/flow/ScanFlow'

export const metadata = { title: 'Nieuwe lijst' }

export default async function NewListPage() {
  if (!(await getSession())) redirect('/inloggen?next=/nieuw')
  return (
    <main className="page-main">
      <ScanFlow />
    </main>
  )
}
