import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { bookCount } from '@/lib/text'
import { LinkButton } from '@/components/ui/Button'
import JoinButton from './JoinButton'

export const metadata = { title: 'Samen een lijst beheren', robots: { index: false } }

type Props = { params: Promise<{ token: string }> }

/** An invite link: who invites you to which list, and a button to join */
export default async function InvitePage({ params }: Props) {
  const { token } = await params
  const client = await db()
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
          <p className="font-medium">Deze uitnodiging werkt niet meer</p>
          <p className="mt-1 text-sm text-muted-foreground">Vraag degene die hem stuurde om een nieuwe link.</p>
          <LinkButton href="/" variant="outline" className="mt-5">Naar Leesplank</LinkButton>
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
          {invite.owner_name ? `${invite.owner_name} vraagt je` : 'Je bent uitgenodigd'} om mee te doen
        </h1>
        <p className="mt-2 text-muted-foreground">
          <Link href={`/l/${invite.slug}`} className="font-medium text-foreground hover:text-primary hover:underline">
            {invite.name}
          </Link>{' '}
          · {bookCount(Number(invite.book_count))}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          Samen houd je deze lijst bij: je kunt boeken toevoegen en weghalen. Bij elk boek staat wie het toevoegde.
        </p>
        <div className="mt-6">
          {session ? (
            <JoinButton token={token} />
          ) : (
            <LinkButton href={`/inloggen?next=${encodeURIComponent(`/mee/${token}`)}`} size="lg">
              Log in om mee te doen
            </LinkButton>
          )}
        </div>
      </div>
    </main>
  )
}
