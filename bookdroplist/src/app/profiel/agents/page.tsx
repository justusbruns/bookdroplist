import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import type { Metadata } from 'next'
import { getSession } from '@/lib/session'
import { agentInstructions } from '@/lib/agent'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'
import { siteOrigin } from '@/lib/site'
import CopyBlock from '@/components/profile/CopyBlock'
import AgentInstructions from '@/components/profile/AgentInstructions'

const m = messages(
  {
    title: 'Agents',
    intro: 'Laat een AI-agent, zoals Claude, je lijsten bijhouden: boeken toevoegen, een foto van je boekenkast inlezen, lijsten maken en delen. De agent werkt met de Leesplank-CLI en kan alles wat jij op de site kunt.',
    quick: 'Snel beginnen',
    quickHint: 'Geef je agent deze opdracht. Hij haalt de instructies zelf op.',
    prompt: (url: string) => `Lees ${url} en volg de instructies, zodat je mijn boekenlijsten op Leesplank kunt bijhouden.`,
    instructions: 'Instructies',
    instructionsHint: 'Plak ze in de instructies of het geheugen van je agent, of sla ze op als skill.',
    skill: 'Als skill in Claude Code',
    skillHint: 'Zet de instructies in je skills-map; Claude gebruikt ze dan vanzelf als het over je boeken gaat.',
    login: 'Hoe je agent inlogt',
    step1: 'Je agent vraagt je e-mailadres en stuurt je een inloglink.',
    step2: 'Je opent de link uit de mail, op je telefoon of computer.',
    step3: 'Je agent is ingelogd. Je geeft nooit een wachtwoord of code.',
    safety: 'Je agent gooit geen lijst weg en maakt niets openbaar zonder het eerst aan jou te vragen.',
  },
  {
    title: 'Agents',
    intro: 'Let an AI agent, like Claude, keep your lists: add books, read in a photo of your bookcase, make and share lists. The agent works with the Leesplank CLI and can do everything you can do on the site.',
    quick: 'Quick start',
    quickHint: 'Give your agent this task. It fetches the instructions itself.',
    prompt: (url: string) => `Read ${url} and follow the instructions, so you can keep my book lists on Leesplank.`,
    instructions: 'Instructions',
    instructionsHint: "Paste them into your agent's instructions or memory, or save them as a skill.",
    skill: 'As a skill in Claude Code',
    skillHint: 'Put the instructions in your skills folder; Claude then uses them by itself whenever your books come up.',
    login: 'How your agent logs in',
    step1: 'Your agent asks for your email address and sends you a login link.',
    step2: 'You open the link in the email, on your phone or computer.',
    step3: 'Your agent is logged in. You never give a password or code.',
    safety: 'Your agent does not delete a list or make anything public without asking you first.',
  },
)

export async function generateMetadata(): Promise<Metadata> {
  return { title: m[await getLocale()].title, robots: { index: false } }
}

export default async function AgentsPage() {
  if (!(await getSession())) redirect('/inloggen?next=/profiel/agents')
  const locale = await getLocale()
  const t = m[locale]
  const site = (process.env.NEXT_PUBLIC_SITE_URL || (await siteOrigin())).replace(/\/+$/, '')
  const doc = `${site}/agent.md?lang=${locale}`
  const install = `mkdir -p ~/.claude/skills/leesplank && curl -fsSL "${doc}" -o ~/.claude/skills/leesplank/SKILL.md`

  return (
    <main className="page-main mx-auto max-w-xl">
      <div className="flex items-start gap-3">
        <Link
          href="/profiel"
          aria-label={locale === 'en' ? 'Back to profile' : 'Terug naar profiel'}
          className="-ml-2 mt-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="page-title">{t.title}</h1>
          <p className="mt-2 text-muted-foreground">{t.intro}</p>
        </div>
      </div>

      <section className="card mt-8 p-5">
        <h2 className="font-medium">{t.quick}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.quickHint}</p>
        <CopyBlock text={t.prompt(doc)} mono={false} className="mt-3" />
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-medium">{t.instructions}</h2>
        <p className="mb-3 mt-1 text-sm text-muted-foreground">{t.instructionsHint}</p>
        <AgentInstructions text={agentInstructions(locale, site)} downloadHref={`/agent.md?lang=${locale}&download=1`} />
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-medium">{t.skill}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.skillHint}</p>
        <CopyBlock text={install} className="mt-3" />
      </section>

      <section className="card mt-4 p-5">
        <h2 className="font-medium">{t.login}</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {[t.step1, t.step2, t.step3].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">{t.safety}</p>
      </section>
    </main>
  )
}
