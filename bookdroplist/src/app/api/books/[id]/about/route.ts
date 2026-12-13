import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { supabaseEnv } from '@/lib/env'
import { findAbout, tidy } from '@/lib/about'

const MONTH = 30 * 86400

function json(body: unknown, maxAge: number, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': `public, max-age=3600, s-maxage=${maxAge}, stale-while-revalidate=${maxAge}` },
  })
}

/**
 * What a book is about: the description saved with it, or one looked up in
 * Wikipedia, Open Library or Google Books. Books are public, so this reads
 * without the visitor's session and the CDN keeps the answer for a month.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  // The reader's language: part of the address, so the CDN keeps one answer per language
  const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'nl'
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ about: null }, MONTH, 400)
  const env = supabaseEnv()
  if (!env) return json({ about: null }, 60, 500)

  const client = createClient(env.url, env.anonKey, { auth: { persistSession: false } })
  const { data: book } = await client
    .from('books')
    .select('title, author, description, openlibrary_work_id, wikidata_qid')
    .eq('id', id)
    .maybeSingle<{
      title: string
      author: string | null
      description: string | null
      openlibrary_work_id: string | null
      wikidata_qid: string | null
    }>()
  if (!book) return json({ about: null }, 3600, 404)

  if (book.description && book.description.trim().length >= 60) {
    return json({ about: { text: tidy(book.description), source: null } }, MONTH)
  }
  const about = await findAbout({
    title: book.title,
    author: book.author,
    olWorkId: book.openlibrary_work_id,
    qid: book.wikidata_qid,
  }, lang).catch(() => null)
  // Nothing found yet: ask again in a day, sources grow
  return json({ about }, about ? MONTH : 86400)
}
