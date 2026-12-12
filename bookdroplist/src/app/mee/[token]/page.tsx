import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { bookCount } from '@/lib/text'
import { LinkButton } from '@/components/ui/Button'
import JoinButton from './JoinButton'
import type { Metadata } from 'next'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'

const m = messages(
  {
    metaTitle: 'Samen een lijst beheren',
    invalid: 'Deze uitnodiging werkt niet meer',
    invalidText: 'Vraag degene die hem stuurde om een nieuwe link.',
    home: 'Naar Leesplank',
    askedBy: (owner: string) => `${owner} vraagt je om mee te doen`,
    invited: 'Je bent uitgenodigd om mee te doen',
    explain: 'Samen houd je deze lijst bij: je kunt boeken toevoegen en weghalen. Bij elk boek staat wie het toevoegde.',
    login: 'Log in om mee te doen',
  },
  {
    metaTitle: 'Keep a list together',
    invalid: 'This invitation no longer works',
    invalidText: 'Ask whoever sent it for a new link.',
    home: 'Go to Leesplank',
    askedBy: (owner: string) => `${owner} invites you to join`,
    invited: 'You’re invited to join',
    explain: 'Together you keep this list up to date: you can add and remove books. Each book shows who added it.',
    login: 'Log in to join',
  },
)

export async function generateMetadata(): Promise<Metadata> {
  return { title: m[await getLocale()].metaTitle, robots: { index: false } }
}

type Props = { params: Promise<{ token: string }> }

/** An invite link: who invites you to which list, and a button to join */
export default async function InvitePage({ params }: Props) {
  const { token } = await params
  const [client, locale] = await Promise.all([db(), getLocale()])
  const t = m[locale]
  const [{ data: invite }, session] = await Promise.all([
    client
      .rpc('invite_preview', { p_token: token })
      .maybeSingle<{ slug: string; name: string; owner_name: string | null; book_count: number; joined: boolean }>(),
    getSession(),
  ])

  if (!invite) {
    return (
      <main className="page-main">
        <div className="card mx-auto max-w-md p-8 text-center">
          <p className="font-medium">{t.invalid}</p>
          <p className="mt-1 text-sm text-muted-foreground">{t.invalidText}</p>
          <LinkButton href="/" variant="outline" className="mt-5">{t.home}</LinkButton>
        </div>
      </main>
    )
  }

  // Already keeping it (or the owner): straight to the list
  if (invite.joined) redirect(`/l/${invite.slug}`)

  return (
    <main className="page-main">
      <div className="card mx-auto max-w-md p-8 text-center">
        <Users className="mx-auto size-10 text-primary" />
        <h1 className="mt-4 font-serif text-2xl font-semibold">
          {invite.owner_name ? t.askedBy(invite.owner_name) : t.invited}
        </h1>
        <p className="mt-2 text-muted-foreground">
          <Link href={`/l/${invite.slug}`} className="font-medium text-foreground hover:text-primary hover:underline">
            {invite.name}
          </Link>{' '}
          · {bookCount(Number(invite.book_count), locale)}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          {t.explain}
        </p>
        <div className="mt-6">
          {session ? (
            <JoinButton token={token} />
          ) : (
            <LinkButton href={`/inloggen?next=${encodeURIComponent(`/mee/${token}`)}`} size="lg">
              {t.login}
            </LinkButton>
          )}
        </div>
      </div>
    </main>
  )
}
