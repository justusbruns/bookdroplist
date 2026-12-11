import Image from 'next/image'
import { Camera, ListChecks, Share2 } from 'lucide-react'
import { getSession } from '@/lib/session'
import ScanFlow from '@/components/flow/ScanFlow'
import LoginForm from '@/components/LoginForm'
import { LinkButton } from '@/components/ui/Button'

const STEPS = [
  { icon: Camera, title: 'Foto', text: 'Fotografeer een plank of een stapel boeken.' },
  { icon: ListChecks, title: 'Vink aan', text: 'Wij herkennen de titels, jij kiest wat klopt.' },
  { icon: Share2, title: 'Deel', text: 'Uitlenen, verkopen of weggeven: deel één link.' },
]

export default async function Home() {
  const session = await getSession()

  if (session) {
    return (
      <main className="page-main">
        <ScanFlow />
      </main>
    )
  }

  return (
    <main className="page-main">
      <section className="mx-auto max-w-2xl pt-4 text-center sm:pt-10">
        <Image src="/logo.svg" alt="" width={56} height={56} className="mx-auto mb-6" priority />
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          Van boekenplank naar deelbare lijst
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground">
          Eén foto van je kast, en je buren zien wat ze bij jou kunnen lenen, kopen of meenemen.
        </p>
        <div className="mx-auto mt-8 max-w-md rounded-xl border bg-card p-5 text-left shadow-sm">
          <p className="mb-3 text-sm font-medium">Begin met je e-mailadres</p>
          <LoginForm />
          <p className="mt-3 text-xs text-muted-foreground">Geen wachtwoord: je krijgt een link per mail.</p>
        </div>
        <LinkButton href="/zoek" variant="link" className="mt-4">
          Of kijk eerst welke boeken er in de buurt zijn
        </LinkButton>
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
