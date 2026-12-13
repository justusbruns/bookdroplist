import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import { getList, slugByLegacy, toEditorEntry } from '@/lib/lists'
import ListEditor from '@/components/list/ListEditor'
import { LinkButton } from '@/components/ui/Button'
import TeamSection from '@/components/list/editor/TeamSection'
import type { Metadata } from 'next'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  { metaTitle: 'Lijst bewerken', back: 'Terug naar de lijst', title: 'Lijst bewerken', done: 'Klaar', autosave: 'Alles wordt vanzelf opgeslagen.' },
  { metaTitle: 'Edit list', back: 'Back to the list', title: 'Edit list', done: 'Done', autosave: 'Everything saves by itself.' },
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
        <div className="flex items-start gap-3">
          <Link
            href={`/l/${slug}`}
            aria-label={t.back}
            title={t.back}
            className="-ml-2 mt-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="page-title">{t.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{t.autosave}</p>
          </div>
          <LinkButton href={`/l/${slug}`} className="mt-1 shrink-0">{t.done}</LinkButton>
        </div>
        <div className="mt-8">
          <ListEditor
            list={{
              slug: list.slug,
              title: list.title,
              description: list.description,
              locationKind: list.locationKind,
              locationName: list.locationName,
              hasLocation: list.latitude !== null,
            }}
            entries={list.entries.map(toEditorEntry)}
          >
            <TeamSection
              slug={list.slug}
              isPublic={list.isPublic}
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
