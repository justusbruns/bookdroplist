import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { findWikidataWork } from './wikidata'
import { mapLimit } from './async'
import { resolveWork } from './works'
import { normalize, repairTitle, sameTitle } from './text'
import { authorAgrees, titleFit } from './recognize'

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
// Few at a time: each one asks up to five sources, and this runs after the response
const COVERS_PER_VIEW = 4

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
      // A name in common with the author, when both are known
      const names = author ? normalize(author).split(' ').filter((w) => w.length > 2) : []
      if (names.length && work.author && !names.some((n) => normalize(work.author).includes(n))) return
      await client.rpc('upsert_work', { p_work_id: null, p_title: b.title, p_author: b.author, p_cover_url: work.coverUrl })
    } catch (error) {
      console.error('Cover lookup failed', b.title, error)
    }
  })
}

/** Entries checked in this instance's lifetime, so a list viewed again does not ask again */
const verified = new Set<string>()
const CHECKS_PER_VIEW = 8

interface CheckEntry {
  id: string
  bookId: string
  title: string
  author: string
  coverUrl: string | null
  workId: string | null
}

/**
 * The check against misreads, for the people who keep a list: a book that
 * was never found in a catalogue (no Open Library work, or no cover) is
 * looked up again. When a source has the same book, with the author agreeing
 * up to a misread letter, the entry is pointed at the book as the source
 * spells it ("Lejo Siepe" becomes "Leo Siepe"), with its cover and year. The
 * shared book row itself is never changed, so nobody can rewrite someone
 * else's book. Runs after the response.
 */
export async function verifyEntries(client: SupabaseClient, listId: string, entries: CheckEntry[]): Promise<void> {
  const todo = entries.filter((e) => (!e.workId || !e.coverUrl) && !verified.has(e.id)).slice(0, CHECKS_PER_VIEW)
  todo.forEach((e) => verified.add(e.id))
  await mapLimit(todo, CONCURRENCY, async (e) => {
    try {
      const work = await resolveWork(e.title, e.author || undefined)
      if (!work || titleFit(e.title, work.title) !== 'same') return
      if (e.author && work.author && !authorAgrees(e.author, work.author)) return
      const title = normalize(work.title) === normalize(e.title) ? e.title : repairTitle(work.title, e.title)
      const author = work.author || e.author
      const changed = normalize(title) !== normalize(e.title) || normalize(author) !== normalize(e.author)
      if (!changed && !(work.coverUrl && !e.coverUrl) && !(work.workId && !e.workId)) return
      const { data: bookId, error } = await client.rpc('upsert_work', {
        p_work_id: work.workId,
        p_title: title,
        p_author: author,
        p_cover_url: work.coverUrl,
        p_publication_year: work.year,
      })
      if (error || !bookId || bookId === e.bookId) return
      const { error: moveError } = await client.from('list_books').update({ book_id: bookId }).eq('id', e.id).eq('list_id', listId)
      // The right book is already on the list: the misread copy goes
      if (moveError?.code === '23505') await client.from('list_books').delete().eq('id', e.id).eq('list_id', listId)
      else if (moveError) console.error('Correcting a book failed', e.title, moveError)
    } catch (error) {
      console.error('Checking a book failed', e.title, error)
    }
  })
}
