import { cache } from 'react'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { db } from '@/lib/api'
import { getMyLists } from '@/lib/lists'
import { getSession } from '@/lib/session'
import { checkHandle } from '@/lib/handle'
import Avatar from '@/components/profile/Avatar'
import ListCard from '@/components/lists/ListCard'
import { LinkButton } from '@/components/ui/Button'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  {
    notFound: 'Niet gevonden',
    description: (name: string) => `De boekenlijsten van ${name} op Rangeur`,
    edit: 'Aanpassen',
    emptyOwn: 'Nog geen openbare lijsten. Zet een lijst op je profielpagina via Profiel.',
    empty: (name: string) => `${name} heeft nog geen openbare lijsten.`,
  },
  {
    notFound: 'Not found',
    description: (name: string) => `${name}’s book lists on Rangeur`,
    edit: 'Edit',
    emptyOwn: 'No public lists yet. Put a list on your profile page via Profile.',
    empty: (name: string) => `${name} has no public lists yet.`,
  },
)

type Props = { params: Promise<{ handle: string }> }

interface PublicProfile {
  id: string
  handle: string
  display_name: string | null
  avatar_url: string | null
}

// One lookup per request, shared by the page and its metadata
const getProfile = cache(async (raw: string): Promise<PublicProfile | null> => {
  const handle = decodeURIComponent(raw).toLowerCase()
  if (checkHandle(handle)) return null
  const client = await db()
  const { data } = await client.rpc('public_profile', { p_handle: handle }).maybeSingle<PublicProfile>()
  return data ?? null
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [profile, t] = await Promise.all([getProfile((await params).handle), getT(m)])
  if (!profile) return { title: t.notFound }
  const name = profile.display_name ?? profile.handle
  return { title: `${name}`, description: t.description(name) }
}

/** rangeur/<handle>: the lists someone made public */
export default async function PublicProfilePage({ params }: Props) {
  const profile = await getProfile((await params).handle)
  if (!profile) notFound()

  const [client, session, t] = await Promise.all([db(), getSession(), getT(m)])
  const lists = await getMyLists(client, profile.id, { publicOnly: true })
  const name = profile.display_name ?? profile.handle
  const own = session?.userId === profile.id

  return (
    <main className="page-main">
      <div className="mb-8 flex items-center gap-4">
        <Avatar name={profile.display_name} email={profile.handle} src={profile.avatar_url} className="size-16 text-2xl" />
        <div className="min-w-0 flex-1">
          <h1 className="page-title truncate">{name}</h1>
          <p className="text-sm text-muted-foreground">@{profile.handle}</p>
        </div>
        {own && (
          <LinkButton href="/profiel" variant="outline" className="hidden sm:inline-flex">
            {t.edit}
          </LinkButton>
        )}
      </div>

      {lists.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((l) => (
            <li key={l.id}>
              <ListCard list={l} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card mx-auto max-w-md p-8 text-center text-sm text-muted-foreground">
          {own ? t.emptyOwn : t.empty(name)}
        </div>
      )}
    </main>
  )
}
