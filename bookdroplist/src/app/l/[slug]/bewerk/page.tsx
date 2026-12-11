import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createSupabaseServerClient } from '@/lib/supabase'
import { getSession } from '@/lib/session'
import { getList } from '@/lib/lists'
import ListEditor from '@/components/list/ListEditor'

export const metadata = { title: 'Lijst bewerken' }

export default async function EditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const session = await getSession()
  if (!session) redirect(`/inloggen?next=${encodeURIComponent(`/l/${slug}/bewerk`)}`)
  const db = await createSupabaseServerClient()
  const list = db ? await getList(db, slug, session.userId) : null
  if (!list) notFound()
  if (!list.canEdit) redirect(`/l/${slug}`)

  return (
    <main className="page-main">
      <div className="page-narrow">
        <Link href={`/l/${slug}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Terug naar de lijst
        </Link>
        <h1 className="page-title">{list.isOwner ? 'Bewerken' : 'Aanvullen'}</h1>
        <p className="page-subtitle">{list.title}</p>
        <div className="mt-8">
          <ListEditor
            list={{
              slug: list.slug,
              title: list.title,
              description: list.description,
              defaultStatus: list.defaultStatus,
              editMode: list.editMode,
              locationKind: list.locationKind,
              locationName: list.locationName,
              hasLocation: list.latitude !== null,
              isOwner: list.isOwner,
              autoKind: list.autoKind,
            }}
            entries={list.entries.map((e) => ({
              id: e.id,
              title: e.title,
              author: e.author,
              coverUrl: e.coverUrl,
              ownStatus: e.ownStatus,
              price: e.price,
            }))}
          />
        </div>
      </div>
    </main>
  )
}
