import 'server-only'
import { NextResponse, after } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from './supabase'
import { getSession, type SessionData } from './session'
import { isStatus, type Status } from './status'
import { enrichWorks } from './enrich'
import { newSlug } from './lists'
import type { AutoKind } from './types'

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export async function db(): Promise<SupabaseClient> {
  const client = await createSupabaseServerClient()
  if (!client) throw new HttpError(500, 'Database niet geconfigureerd')
  return client
}

export async function authed(): Promise<{ client: SupabaseClient; session: SessionData }> {
  const session = await getSession()
  if (!session) throw new HttpError(401, 'Log eerst in')
  return { client: await db(), session }
}

/** Wrap a route handler: HttpError becomes a JSON error, anything else a 500 */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args)
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message }, { status: error.status })
      }
      console.error(error)
      return NextResponse.json({ error: 'Er ging iets mis' }, { status: 500 })
    }
  }
}

/** The JSON body of a request; a broken body counts as empty */
export async function body(request: Request): Promise<Record<string, unknown>> {
  const data = await request.json().catch(() => null)
  return data && typeof data === 'object' ? data : {}
}

interface IncomingBook {
  workId: string | null
  title: string
  author: string | null
  coverUrl: string | null
  year: number | null
  /** ISBN-13 from a scanned barcode, stored on the list entry */
  isbn: string | null
}

export function parseBooks(value: unknown): IncomingBook[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'Geen boeken ontvangen')
  const books = value
    .filter((b): b is Record<string, unknown> & { title: string } => !!b && typeof b === 'object' && typeof b.title === 'string')
    .map((b): IncomingBook => ({
      workId: typeof b.workId === 'string' && /^OL\d+W$/.test(b.workId) ? b.workId : null,
      title: b.title.trim().slice(0, 300),
      author: typeof b.author === 'string' ? b.author.trim().slice(0, 200) : null,
      coverUrl: typeof b.coverUrl === 'string' && /^https:\/\//.test(b.coverUrl) ? b.coverUrl.slice(0, 500) : null,
      year: typeof b.year === 'number' && Number.isInteger(b.year) ? b.year : null,
      isbn: typeof b.isbn === 'string' && /^97[89]\d{10}$/.test(b.isbn) ? b.isbn : null,
    }))
    .filter((b) => b.title.length > 0)
  if (books.length > 200) throw new HttpError(400, 'Te veel boeken in één keer')
  return books
}

interface SavedBook {
  bookId: string
  isbn: string | null
}

/**
 * Each incoming book to a books.id (work), via the upsert_work database
 * function. Duplicates (same work twice) are merged; the first ISBN wins.
 */
export async function upsertWorks(client: SupabaseClient, books: IncomingBook[]): Promise<SavedBook[]> {
  const ids = await Promise.all(
    books.map(async (b) => {
      const { data, error } = await client.rpc('upsert_work', {
        p_work_id: b.workId ?? null,
        p_title: b.title,
        p_author: b.author ?? '',
        p_cover_url: b.coverUrl,
        p_publication_year: b.year,
      })
      if (error || !data) {
        console.error('upsert_work failed', b.title, error)
        return null
      }
      return data as string
    }),
  )
  const saved = new Map<string, SavedBook>()
  ids.forEach((id, i) => {
    if (!id) return
    const prev = saved.get(id)
    if (!prev) saved.set(id, { bookId: id, isbn: books[i].isbn })
    else prev.isbn ??= books[i].isbn
  })
  const found = [...saved.values()]
  // Link to Wikidata in the background, after the response is sent
  after(() => enrichWorks(client, found.map((b) => b.bookId)))
  return found
}

export function parseStatus(value: unknown): Status | undefined {
  if (value === undefined) return undefined
  if (!isStatus(value)) throw new HttpError(400, 'Onbekende status')
  return value
}

/**
 * A list someone wants to change, looked up by slug. Adding books is open to
 * anyone signed in when the list is anyone_with_link; everything else is for
 * the owner. RLS enforces the same in the database.
 */
export async function editableList(slug: string, { ownerOnly }: { ownerOnly: boolean }) {
  const { client, session } = await authed()
  const { data: list } = await client
    .from('lists')
    .select('id, user_id, edit_mode')
    .eq('share_url', slug)
    .maybeSingle<{ id: string; user_id: string | null; edit_mode: string }>()
  if (!list) throw new HttpError(404, 'Lijst niet gevonden')
  const isOwner = list.user_id === session.userId
  if (!isOwner && (ownerOnly || list.edit_mode !== 'anyone_with_link')) {
    throw new HttpError(403, ownerOnly ? 'Alleen de eigenaar kan dit aanpassen' : 'Alleen de eigenaar kan boeken toevoegen')
  }
  return { client, session, listId: list.id, isOwner }
}

/** A new list owned by the signed-in user */
export async function createList(
  client: SupabaseClient,
  fields: { userId: string; name: string; defaultStatus: Status; autoKind?: AutoKind },
): Promise<{ id: string; slug: string }> {
  const slug = newSlug()
  const { data, error } = await client
    .from('lists')
    .insert({
      share_url: slug,
      name: fields.name,
      user_id: fields.userId,
      default_status: fields.defaultStatus,
      auto_kind: fields.autoKind ?? null,
    })
    .select('id')
    .single<{ id: string }>()
  if (error || !data) {
    console.error('Create list failed', error)
    throw new HttpError(500, 'De lijst kon niet worden gemaakt')
  }
  return { id: data.id, slug }
}

/**
 * Put saved books on a list, after the books already there. A book that is
 * already on it is marked as seen again (last_seen_at) instead of added twice.
 */
export async function addEntries(
  client: SupabaseClient,
  listId: string,
  books: SavedBook[],
  userId: string,
): Promise<{ added: number; seenAgain: number }> {
  const { data: existing } = await client.from('list_books').select('book_id, position').eq('list_id', listId)
  const present = new Set((existing ?? []).map((e) => e.book_id as string))
  let position = Math.max(-1, ...(existing ?? []).map((e) => e.position as number)) + 1

  const toAdd = books.filter((b) => !present.has(b.bookId))
  const seenAgain = books.filter((b) => present.has(b.bookId)).map((b) => b.bookId)

  if (toAdd.length) {
    const { error } = await client.from('list_books').insert(
      toAdd.map((b) => ({ list_id: listId, book_id: b.bookId, isbn: b.isbn, position: position++, added_by: userId })),
    )
    if (error) {
      console.error('Add entries failed', error)
      throw new HttpError(500, 'Toevoegen lukte niet')
    }
  }
  if (seenAgain.length) {
    await client
      .from('list_books')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('list_id', listId)
      .in('book_id', seenAgain)
  }
  return { added: toAdd.length, seenAgain: seenAgain.length }
}

/** Mark a list as just changed, for "Bijgewerkt ..." and the order of Mijn lijsten */
export async function touchList(client: SupabaseClient, listId: string): Promise<void> {
  await client.from('lists').update({ updated_at: new Date().toISOString() }).eq('id', listId)
}
