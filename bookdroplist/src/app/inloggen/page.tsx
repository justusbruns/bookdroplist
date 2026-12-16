import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { safeRedirectPath } from '@/lib/redirect'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'
import LoginForm from '@/components/LoginForm'
import Alert from '@/components/ui/Alert'

const m = messages(
  {
    metaTitle: 'Inloggen',
    title: 'Inloggen',
    subtitle: 'Vul je e-mailadres in. Je krijgt een link waarmee je direct binnen bent, of log in met je wachtwoord.',
    expired: 'Die link werkte niet meer. Vraag een nieuwe aan.',
  },
  {
    metaTitle: 'Log in',
    title: 'Log in',
    subtitle: 'Enter your email address. You’ll get a link that signs you straight in, or log in with your password.',
    expired: 'That link no longer works. Ask for a new one.',
  },
)

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT(m)).metaTitle }
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; fout?: string }> }) {
  const { next, fout } = await searchParams
  const target = safeRedirectPath(next)
  if (await getSession()) redirect(target)
  const t = await getT(m)

  return (
    <main className="page-main">
      <div className="mx-auto max-w-sm pt-6">
        <h1 className="page-title">{t.title}</h1>
        <p className="page-subtitle">{t.subtitle}</p>
        {fout && <Alert className="mt-4">{t.expired}</Alert>}
        <div className="mt-6">
          <LoginForm redirect={target} />
        </div>
      </div>
    </main>
  )
}
