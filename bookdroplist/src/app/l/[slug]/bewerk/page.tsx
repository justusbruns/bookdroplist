import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getList, slugByLegacy, toEditorEntry } from '@/lib/lists'
import ListEditor from '@/components/list/ListEditor'
import TeamSection from '@/components/list/editor/TeamSection'
import type { Metadata } from 'next'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  { metaTitle: 'Lijst bewerken', back: 'Terug naar de lijst', title: 'Bewerken' },
  { metaTitle: 'Edit list', back: 'Back to the list', title: 'Edit' },
)

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT(m)).metaTitle }
}

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const session = await getSession()
  if (!session) redirect(`/inloggen?next=${encodeURIComponent(`/l/${slug}/bewerk`)}`)
  const client = await db()
  const list = await getList(client, slug, session.userId)
  if (!list) {
    const now = await slugByLegacy(client, slug)
    if (now) redirect(`/l/${now}/bewerk`)
    notFound()
  }
  if (!list.isOwner) redirect(`/l/${slug}`)
  const t = await getT(m)
  const { data: invite } = await client.from('list_invites').select('token').eq('list_id', list.id).maybeSingle<{ token: string }>()

  return (
    <main className="page-main">
      <div className="page-narrow">
        <Link href={`/l/${slug}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> {t.back}
        </Link>
        <h1 className="page-title">{t.title}</h1>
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
