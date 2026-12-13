import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { findWikidataWork } from './wikidata'
import { mapLimit } from './async'
import { resolveWork } from './works'
import { normalize, sameTitle } from './text'

const CONCURRENCY = 4

/**
 * Link saved books to their Wikidata work. Runs after the response (via
 * after()), so saving a list never waits on it. Books already checked are
 * skipped by set_work_wikidata itself.
 */
export async function enrichWorks(client: SupabaseClient, bookIds: string[]): Promise<void> {
  const ids = [...new Set(bookIds)]
  if (!ids.length) return
  const { data: books } = await client
    .from('books')
    .select('id, title, author')
    .in('id', ids)
    .is('wikidata_qid', null)
    .or(`wikidata_checked_at.is.null,wikidata_checked_at.lt.${new Date(Date.now() - 30 * 86400_000).toISOString()}`)
  await mapLimit(books ?? [], CONCURRENCY, async (b) => {
    try {
      const work = await findWikidataWork(b.title, b.author)
      await client.rpc('set_work_wikidata', {
        p_book_id: b.id,
        p_qid: work?.qid ?? null,
        p_labels: work ? work.labels.join(' | ') : null,
      })
    } catch (error) {
      console.error('Wikidata enrichment failed', b.title, error)
    }
  })
}

/** Books tried in this instance's lifetime, so a list viewed again does not ask again */
const coverTried = new Set<string>()
const COVERS_PER_VIEW = 8

/**
 * Look again for covers of books that have none: a source can have been
 * unreachable when the book was saved, or know the book only later. Runs
 * after the response; upsert_work fills a missing cover and keeps an existing one.
 */
export async function fillCovers(client: SupabaseClient, bookIds: string[]): Promise<void> {
  const ids = [...new Set(bookIds)].filter((id) => !coverTried.has(id)).slice(0, COVERS_PER_VIEW)
  if (!ids.length) return
  ids.forEach((id) => coverTried.add(id))
  const { data: books } = await client.from('books').select('title, author').in('id', ids).is('cover_url', null)
  await mapLimit(books ?? [], CONCURRENCY, async (b: { title: string; author: string }) => {
    try {
      const author = /^(onbekend|unknown)$/i.test(b.author) ? undefined : b.author
      const work = await resolveWork(b.title, author)
      if (!work?.coverUrl || !sameTitle(work.title, b.title)) return
      const surname = author ? normalize(author).split(' ').pop() : undefined
      if (surname && work.author && !normalize(work.author).includes(surname)) return
      await client.rpc('upsert_work', { p_work_id: null, p_title: b.title, p_author: b.author, p_cover_url: work.coverUrl })
    } catch (error) {
      console.error('Cover lookup failed', b.title, error)
    }
  })
}
