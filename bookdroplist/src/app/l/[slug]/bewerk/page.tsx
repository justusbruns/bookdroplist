import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getList, toEditorEntry } from '@/lib/lists'
import ListEditor from '@/components/list/ListEditor'
import TeamSection from '@/components/list/editor/TeamSection'

export const metadata = { title: 'Lijst bewerken' }

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const session = await getSession()
  if (!session) redirect(`/inloggen?next=${encodeURIComponent(`/l/${slug}/bewerk`)}`)
  const client = await db()
  const list = await getList(client, slug, session.userId)
  if (!list) notFound()
  if (!list.isOwner) redirect(`/l/${slug}`)
  const { data: invite } = await client.from('list_invites').select('token').eq('list_id', list.id).maybeSingle<{ token: string }>()

  return (
    <main className="page-main">
      <div className="page-narrow">
        <Link href={`/l/${slug}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Terug naar de lijst
        </Link>
        <h1 className="page-title">Bewerken</h1>
        <p className="page-subtitle">{list.title}</p>
        <div className="mt-8">
          <ListEditor
            list={{
              slug: list.slug,
              title: list.title,
              description: list.description,
              isPublic: list.isPublic,
              locationKind: list.locationKind,
              locationName: list.locationName,
              hasLocation: list.latitude !== null,
            }}
            entries={list.entries.map(toEditorEntry)}
          >
            <TeamSection
              slug={list.slug}
              open={list.open}
              inviteToken={invite?.token ?? null}
              members={list.team.filter((m) => !m.isOwner)}
            />
          </ListEditor>
        </div>
      </div>
    </main>
  )
}
