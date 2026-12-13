import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { db } from '@/lib/api'
import { slugByLegacy } from '@/lib/lists'
import { ListView, listMetadata, load } from './view'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ nieuw?: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  return listMetadata(slug)
}

/**
 * A list by its code. A public list of someone with a page has a readable
 * address, /justus/kookboeken: the code sends you there. Old long codes send
 * you to the list's short one.
 */
export default async function ListPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { nieuw } = await searchParams
  const { list, readable } = await load(slug)
  if (!list) {
    // An old long code: the list now has a short one
    const now = await slugByLegacy(await db(), slug)
    if (now) redirect(`/l/${now}`)
    notFound()
  }
  if (readable) redirect(nieuw ? `${readable}?nieuw=${encodeURIComponent(nieuw)}` : readable)
  return <ListView slug={slug} nieuw={nieuw} />
}
