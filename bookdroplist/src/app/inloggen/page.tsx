import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { safeRedirectPath } from '@/lib/redirect'
import LoginForm from '@/components/LoginForm'

export const metadata = { title: 'Inloggen' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; fout?: string }> }) {
  const { next, fout } = await searchParams
  const target = safeRedirectPath(next)
  if (await getSession()) redirect(target)

  return (
    <main className="page-main">
      <div className="mx-auto max-w-sm pt-6">
        <h1 className="page-title">Inloggen</h1>
        <p className="page-subtitle">Vul je e-mailadres in. Je krijgt een link waarmee je direct binnen bent.</p>
        {fout && <p className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">Die link werkte niet meer. Vraag een nieuwe aan.</p>}
        <div className="mt-6">
          <LoginForm redirect={target} />
        </div>
      </div>
    </main>
  )
}
