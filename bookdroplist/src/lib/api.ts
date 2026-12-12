import 'server-only'
import { NextResponse, after } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from './supabase'
import { getSession, type SessionData } from './session'
import { isStatus, type Status } from './status'
import { enrichWorks } from './enrich'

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

export interface IncomingBook {
  workId?: string | null
  title: string
  author?: string | null
  coverUrl?: string | null
  year?: number | null
  /** ISBN-13 from a scanned barcode, stored on the list entry */
  isbn?: string | null
}

export function parseBooks(value: unknown): IncomingBook[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'Geen boeken ontvangen')
  const books = value
    .filter((b): b is IncomingBook => !!b && typeof b === 'object' && typeof (b as IncomingBook).title === 'string')
    .map((b) => ({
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

export interface SavedBook {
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
        p_cover_url: b.coverUrl ?? null,
        p_publication_year: b.year ?? null,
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
    if (!prev) saved.set(id, { bookId: id, isbn: books[i].isbn ?? null })
    else if (!prev.isbn && books[i].isbn) prev.isbn = books[i].isbn ?? null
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
