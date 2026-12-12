import Logo from '@/components/Logo'
import Link from 'next/link'
import { ArrowRight, Camera, ListChecks, Share2 } from 'lucide-react'
import { getSession } from '@/lib/session'
import MyLists from '@/components/lists/MyLists'
import LoginForm from '@/components/LoginForm'

const STEPS = [
  { icon: Camera, title: 'Foto', text: 'Fotografeer een plank of een stapel boeken.' },
  { icon: ListChecks, title: 'Vink aan', text: 'Wij herkennen de titels, jij kiest wat klopt.' },
  { icon: Share2, title: 'Deel', text: 'Stuur de link, of zet de lijst op je eigen pagina.' },
]

export default async function Home() {
  const session = await getSession()

  if (session) return <MyLists session={session} />

  return (
    <main className="page-main">
      <section className="mx-auto max-w-2xl pt-4 text-center sm:pt-10">
        <Logo size={56} priority className="mx-auto mb-6 h-auto w-14" />
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          Van boekenplank naar deelbare lijst
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground">
          Eén foto van je kast en je hebt een lijst van je boeken. Deel hem met wie je wilt.
        </p>
        <div className="mx-auto mt-8 max-w-md rounded-xl border bg-card p-5 text-left shadow-sm">
          <p className="mb-3 text-sm font-medium">Begin met je e-mailadres</p>
          <LoginForm />
          <p className="mt-3 text-xs text-muted-foreground">Geen wachtwoord: je krijgt een link per mail.</p>
        </div>
        <Link href="/ontdek" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          Of bekijk eerst lijsten van anderen <ArrowRight className="size-4" />
        </Link>
      </section>

      <section className="mx-auto mt-16 grid max-w-3xl gap-4 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="card p-5">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                {i + 1}
              </span>
              <Icon className="size-4 text-primary" />
              <h2 className="font-medium">{title}</h2>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
