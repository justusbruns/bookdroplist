import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { findWikidataWork } from './wikidata'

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
  const todo = books ?? []

  let next = 0
  async function worker() {
    while (next < todo.length) {
      const b = todo[next++]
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
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, todo.length) }, worker))
}
