import { redirect } from 'next/navigation'
import { db } from '@/lib/api'
import { getSession } from '@/lib/session'
import type { Metadata } from 'next'
import ScanFlow, { type TargetList } from '@/components/flow/ScanFlow'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages({ metaTitle: 'Boeken toevoegen' }, { metaTitle: 'Add books' })

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT(m)).metaTitle }
}

export default async function NewListPage({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const session = await getSession()
  if (!session) {
    // Keep what was asked (a shared link, ?via=…) for after signing in
    const query = new URLSearchParams(
      Object.entries(await searchParams).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, v]])),
    ).toString()
    redirect(`/inloggen?next=${encodeURIComponent(query ? `/nieuw?${query}` : '/nieuw')}`)
  }
  const client = await db()
  // The lists I keep, alone or with others, newest first: the books can also go onto one of these
  const { data: memberOf } = await client.from('list_members').select('list_id').eq('user_id', session.userId)
  const shared = (memberOf ?? []).map((m) => m.list_id as string)
  const { data, error } = await client
    .from('lists')
    .select('slug:share_url, title:name')
    .or(shared.length ? `user_id.eq.${session.userId},id.in.(${shared.join(',')})` : `user_id.eq.${session.userId}`)
    .order('updated_at', { ascending: false, nullsFirst: false })
    .returns<TargetList[]>()
  if (error) console.error('My lists for /nieuw failed', error)
  const lists = data ?? []

  // Someone else's open list ("tips welkom"): books can go onto that one too
  const naar = (await searchParams).naar
  if (typeof naar === 'string' && !lists.some((l) => l.slug === naar)) {
    const { data: open } = await client
      .from('lists')
      .select('slug:share_url, title:name')
      .eq('share_url', naar)
      .eq('edit_mode', 'anyone_with_link')
      .maybeSingle<TargetList>()
    if (open) lists.unshift(open)
  }

  return (
    <main className="page-main">
      <ScanFlow lists={lists} />
    </main>
  )
}
