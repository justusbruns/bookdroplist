import Logo from '@/components/Logo'
import Link from 'next/link'
import { ArrowRight, Camera, ListChecks, Share2 } from 'lucide-react'
import { getSession } from '@/lib/session'
import MyLists from '@/components/lists/MyLists'
import LoginForm from '@/components/LoginForm'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  {
    step1Title: 'Foto',
    step1Text: 'Fotografeer een plank of een stapel boeken.',
    step2Title: 'Vink aan',
    step2Text: 'Wij herkennen de titels, jij kiest wat klopt.',
    step3Title: 'Deel',
    step3Text: 'Stuur de link, of zet de lijst op je eigen pagina.',
    heading: 'Van boekenplank naar deelbare lijst',
    intro: 'Eén foto van je kast en je hebt een lijst van je boeken. Deel hem met wie je wilt.',
    start: 'Begin met je e-mailadres',
    noPassword: 'Geen wachtwoord nodig: je krijgt een link per mail.',
    browse: 'Of bekijk eerst lijsten van anderen',
  },
  {
    step1Title: 'Photo',
    step1Text: 'Take a photo of a shelf or a pile of books.',
    step2Title: 'Tick',
    step2Text: 'We recognise the titles, you pick the ones that are right.',
    step3Title: 'Share',
    step3Text: 'Send the link, or put the list on your own page.',
    heading: 'From bookshelf to shareable list',
    intro: 'One photo of your bookcase and you have a list of your books. Share it with whoever you like.',
    start: 'Start with your email address',
    noPassword: 'No password needed: we email you a link.',
    browse: 'Or browse other people’s lists first',
  },
)

export default async function Home() {
  const session = await getSession()

  if (session) return <MyLists session={session} />

  const t = await getT(m)
  const STEPS = [
    { icon: Camera, title: t.step1Title, text: t.step1Text },
    { icon: ListChecks, title: t.step2Title, text: t.step2Text },
    { icon: Share2, title: t.step3Title, text: t.step3Text },
  ]

  return (
    <main className="page-main">
      <section className="mx-auto max-w-2xl pt-4 text-center sm:pt-10">
        <Logo size={56} priority className="mx-auto mb-6 h-auto w-14" />
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
          {t.heading}
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-lg text-muted-foreground">
          {t.intro}
        </p>
        <div className="mx-auto mt-8 max-w-md rounded-xl border bg-card p-5 text-left shadow-sm">
          <p className="mb-3 text-sm font-medium">{t.start}</p>
          <LoginForm />
          <p className="mt-3 text-xs text-muted-foreground">{t.noPassword}</p>
        </div>
        <Link href="/ontdek" className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
          {t.browse} <ArrowRight className="size-4" />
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
