import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { db } from '@/lib/api'
import { checkHandle } from '@/lib/handle'
import { slugByName } from '@/lib/lists'
import { ListView, listMetadata } from '../../l/[slug]/view'

// The readable address of a public list, /justus/kookboeken: the same page as /l/<code>

type Props = { params: Promise<{ handle: string; list: string }>; searchParams: Promise<{ nieuw?: string }> }

const resolve = cache(async (rawHandle: string, rawName: string): Promise<string | null> => {
  const handle = decodeURIComponent(rawHandle).toLowerCase()
  if (checkHandle(handle)) return null
  const client = await db()
  const { data } = await client.rpc('public_profile', { p_handle: handle }).maybeSingle<{ id: string }>()
  if (!data) return null
  return slugByName(client, data.id, decodeURIComponent(rawName).toLowerCase())
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { handle, list } = await params
  const slug = await resolve(handle, list)
  if (!slug) return {}
  return listMetadata(slug)
}

export default async function ReadableListPage({ params, searchParams }: Props) {
  const { handle, list } = await params
  const slug = await resolve(handle, list)
  if (!slug) notFound()
  const { nieuw } = await searchParams
  return <ListView slug={slug} nieuw={nieuw} />
}
