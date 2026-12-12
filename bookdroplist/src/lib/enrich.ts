import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { findWikidataWork } from './wikidata'
import { mapLimit } from './async'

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
