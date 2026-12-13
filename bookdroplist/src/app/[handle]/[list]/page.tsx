import type { Metadata } from 'next'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { db } from '@/lib/api'
import { checkHandle } from '@/lib/handle'
import { slugByName } from '@/lib/lists'
import ListPage, { generateMetadata as listMetadata } from '../../l/[slug]/page'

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

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { handle, list } = await params
  const slug = await resolve(handle, list)
  if (!slug) return {}
  return listMetadata({ params: Promise.resolve({ slug }), searchParams })
}

export default async function ReadableListPage({ params, searchParams }: Props) {
  const { handle, list } = await params
  const slug = await resolve(handle, list)
  if (!slug) notFound()
  return ListPage({ params: Promise.resolve({ slug }), searchParams })
}
