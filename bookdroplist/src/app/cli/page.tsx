import type { Metadata } from 'next'
import { CheckCircle2, XCircle } from 'lucide-react'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  {
    title: 'Ingelogd in de terminal',
    body: 'Je kunt dit venster sluiten en teruggaan naar je terminal. De opdrachtregel is nu ingelogd; deze browser niet.',
    failTitle: 'Dat lukte niet',
    failBody: 'Deze link is verlopen of al gebruikt. Start het inloggen in je terminal opnieuw.',
  },
  {
    title: 'Logged in on the command line',
    body: 'You can close this window and go back to your terminal. The command line is now logged in; this browser is not.',
    failTitle: 'That did not work',
    failBody: 'This link has expired or was used already. Start logging in from your terminal again.',
  },
)

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT(m)).title, robots: { index: false } }
}

/** Where a magic link asked for by the command line ends up */
export default async function CliPage({ searchParams }: { searchParams: Promise<{ fout?: string }> }) {
  const [{ fout }, t] = await Promise.all([searchParams, getT(m)])
  const ok = !fout
  return (
    <main className="page-main">
      <div className="page-narrow text-center">
        {ok ? <CheckCircle2 className="mx-auto size-12 text-success" /> : <XCircle className="mx-auto size-12 text-destructive" />}
        <h1 className="page-title mt-4">{ok ? t.title : t.failTitle}</h1>
        <p className="mx-auto mt-3 max-w-md text-muted-foreground">{ok ? t.body : t.failBody}</p>
      </div>
    </main>
  )
}
