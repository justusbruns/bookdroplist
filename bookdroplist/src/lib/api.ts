import 'server-only'
import { NextResponse, after } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createSupabaseServerClient } from './supabase'
import { getSession, type SessionData } from './session'
import { enrichWorks, fillCovers } from './enrich'
import { newSlug } from './lists'
import { checkHandle, suggestHandle } from './handle'
import { DESCRIPTION_MAX } from './types'
import { getLocale } from './locale'

import { HttpError } from './errors'
export { HttpError }

export async function db(): Promise<SupabaseClient> {
  const client = await createSupabaseServerClient()
  if (!client) throw new HttpError(500, { nl: 'Database niet geconfigureerd', en: 'Database not configured' })
  return client
}

export async function authed(): Promise<{ client: SupabaseClient; session: SessionData }> {
  const session = await getSession()
  if (!session) throw new HttpError(401, { nl: 'Log eerst in', en: 'Log in first' })
  return { client: await db(), session }
}

/** Wrap a route handler: HttpError becomes a JSON error, anything else a 500 */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args)
    } catch (error) {
      const locale = await getLocale().catch(() => 'nl' as const)
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.text[locale] }, { status: error.status })
      }
      console.error(error)
      return NextResponse.json({ error: locale === 'en' ? 'Something went wrong' : 'Er ging iets mis' }, { status: 500 })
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
  /** The web page this book was found on (an article, a list), if any */
  source: Source | null
}

type Source = { url: string; title: string | null }

export function parseBooks(value: unknown): IncomingBook[] {
  if (!Array.isArray(value)) throw new HttpError(400, { nl: 'Geen boeken ontvangen', en: 'No books received' })
  const books = value
    .filter((b): b is Record<string, unknown> & { title: string } => !!b && typeof b === 'object' && typeof b.title === 'string')
    .map((b): IncomingBook => ({
      workId: typeof b.workId === 'string' && /^OL\d+W$/.test(b.workId) ? b.workId : null,
      title: b.title.trim().slice(0, 300),
      author: typeof b.author === 'string' ? b.author.trim().slice(0, 200) : null,
      coverUrl: typeof b.coverUrl === 'string' && /^https:\/\//.test(b.coverUrl) ? b.coverUrl.slice(0, 500) : null,
      year: typeof b.year === 'number' && Number.isInteger(b.year) ? b.year : null,
      isbn: typeof b.isbn === 'string' && /^97[89]\d{10}$/.test(b.isbn) ? b.isbn : null,
      source: parseSource(b.source),
    }))
    .filter((b) => b.title.length > 0)
  if (books.length > 200) throw new HttpError(400, { nl: 'Te veel boeken in één keer', en: 'Too many books at once' })
  return books
}

/**
 * Books that are already saved, by their id (a book on another list): checked
 * against the books table, at most 200.
 */
export async function savedBooks(client: SupabaseClient, value: unknown): Promise<SavedBook[]> {
  if (!Array.isArray(value)) return []
  const ids = [...new Set(value.filter((v): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v)))].slice(0, 200)
  if (!ids.length) return []
  const { data } = await client.from('books').select('id').in('id', ids)
  return (data ?? []).map((b) => ({ bookId: b.id as string, isbn: null, source: null }))
}

interface SavedBook {
  bookId: string
  isbn: string | null
  source: Source | null
}

/** Books looked up right after loading: a whole shelf photo, not the four of a page view */
const IMPORT_COVERS = 24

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
        p_isbn: b.isbn,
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
    if (!prev) saved.set(id, { bookId: id, isbn: books[i].isbn, source: books[i].source })
    else {
      prev.isbn ??= books[i].isbn
      prev.source ??= books[i].source
    }
  })
  const found = [...saved.values()]
  // After the response is sent: link to Wikidata, and look up the ISBN and
  // cover of books that came in without one, so they show up with a cover
  // the first time instead of after a few views
  const bookIds = found.map((b) => b.bookId)
  after(() => Promise.all([enrichWorks(client, bookIds), fillCovers(client, bookIds, IMPORT_COVERS)]))
  return found
}

/** A list of the signed-in user, looked up by slug. RLS enforces the same in the database. */
export async function ownList(slug: string) {
  const { client, session } = await authed()
  const { data: list } = await client
    .from('lists')
    .select('id, user_id')
    .eq('share_url', slug)
    .maybeSingle<{ id: string; user_id: string | null }>()
  if (!list) throw new HttpError(404, { nl: 'Lijst niet gevonden', en: 'List not found' })
  if (list.user_id !== session.userId) throw new HttpError(403, { nl: 'Alleen de eigenaar kan deze lijst aanpassen', en: 'Only the owner can change this list' })
  return { client, session, listId: list.id }
}

export type ListRole = 'owner' | 'member' | 'guest'

/**
 * A list and what the signed-in user may do with it: the owner and members
 * keep it, anyone may add books to an open one. RLS enforces the same.
 */
export async function listAccess(slug: string) {
  const { client, session } = await authed()
  const { data: list } = await client
    .from('lists')
    .select('id, user_id, edit_mode')
    .eq('share_url', slug)
    .maybeSingle<{ id: string; user_id: string | null; edit_mode: string }>()
  if (!list) throw new HttpError(404, { nl: 'Lijst niet gevonden', en: 'List not found' })
  let role: ListRole = list.user_id === session.userId ? 'owner' : 'guest'
  if (role === 'guest') {
    const { data: member } = await client
      .from('list_members')
      .select('user_id')
      .eq('list_id', list.id)
      .eq('user_id', session.userId)
      .maybeSingle()
    if (member) role = 'member'
  }
  const open = list.edit_mode === 'anyone_with_link'
  return { client, session, listId: list.id, role, canAdd: role !== 'guest' || open }
}

/** A new list owned by the signed-in user */
export async function createList(
  client: SupabaseClient,
  fields: { userId: string; name: string; description?: string | null },
): Promise<{ id: string; slug: string }> {
  const slug = newSlug()
  const { data, error } = await client
    .from('lists')
    .insert({
      share_url: slug,
      name: fields.name,
      description: fields.description ?? null,
      user_id: fields.userId,
    })
    .select('id')
    .single<{ id: string }>()
  if (error || !data) {
    console.error('Create list failed', error)
    throw new HttpError(500, { nl: 'De lijst kon niet worden gemaakt', en: 'The list could not be created' })
  }
  return { id: data.id, slug }
}

/**
 * Put saved books on a list, after the books already there. A book that is
 * already on it is not added twice.
 */
export async function addEntries(
  client: SupabaseClient,
  listId: string,
  books: SavedBook[],
  userId: string,
): Promise<{ added: number; already: number }> {
  const { data: existing } = await client.from('list_books').select('book_id, position').eq('list_id', listId)
  const present = new Set((existing ?? []).map((e) => e.book_id as string))
  let position = Math.max(-1, ...(existing ?? []).map((e) => e.position as number)) + 1

  const toAdd = books.filter((b) => !present.has(b.bookId))

  if (toAdd.length) {
    const { error } = await client.from('list_books').insert(
      toAdd.map((b) => ({
        list_id: listId,
        book_id: b.bookId,
        isbn: b.isbn,
        position: position++,
        added_by: userId,
        source_url: b.source?.url ?? null,
        source_title: b.source?.title ?? null,
      })),
    )
    if (error) {
      console.error('Add entries failed', error)
      throw new HttpError(500, { nl: 'Toevoegen lukte niet', en: 'Adding failed' })
    }
  }
  return { added: toAdd.length, already: books.length - toAdd.length }
}

/**
 * My handle for the public page (/<handle>). Someone who has none gets one
 * made from their name or email, with -2, -3 … when it is taken, so the page
 * exists without a separate step.
 */
export async function ensureHandle(client: SupabaseClient, userId: string, email: string): Promise<string | null> {
  const { data: me } = await client
    .from('users')
    .select('handle, display_name')
    .eq('id', userId)
    .maybeSingle<{ handle: string | null; display_name: string | null }>()
  if (!me) return null
  if (me.handle) return me.handle

  let base = suggestHandle(me.display_name || email).slice(0, 26)
  if (base.length < 2 || checkHandle(base)) base = `lezer-${base}`.replace(/-+$/, '').slice(0, 26)
  for (let i = 1; i <= 6; i++) {
    const candidate = i === 1 ? base : `${base}-${i}`
    if (checkHandle(candidate)) continue
    const { error } = await client.from('users').update({ handle: candidate }).eq('id', userId).is('handle', null)
    if (!error) return candidate
    if (error.code !== '23505') {
      console.error('Claiming a handle failed', error)
      return null
    }
  }
  return null
}

/** A list's short description: one line, at most 140 characters, or null */
export function cleanDescription(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return value.replace(/\s+/g, ' ').trim().slice(0, DESCRIPTION_MAX) || null
}

/** A source as sent by the browser: an http(s) address and an optional title, or null */
export function parseSource(value: unknown): Source | null {
  if (!value || typeof value !== 'object') return null
  const { url, title } = value as Record<string, unknown>
  if (typeof url !== 'string' || !/^https?:\/\/\S+$/i.test(url) || url.length > 2000) return null
  return { url, title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : null }
}
