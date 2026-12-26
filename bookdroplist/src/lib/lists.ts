import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { unstable_rethrow } from 'next/navigation'
import { bookCount } from './text'
import { messages, type Locale } from './i18n'
import { getLocale } from './locale'
import type { EditorEntry, LocationKind } from './types'

const m = messages(
  { someone: 'Iemand', someoneLower: 'iemand', you: 'jou' },
  { someone: 'Someone', someoneLower: 'someone', you: 'you' },
)

/** The visitor's language for names like "Iemand"; Dutch outside a request */
async function nameLocale(): Promise<Locale> {
  try {
    return await getLocale()
  } catch (error) {
    unstable_rethrow(error)
    return 'nl'
  }
}

export interface EntryView {
  id: string
  bookId: string
  title: string
  author: string
  coverUrl: string | null
  year: number | null
  description: string | null
  publisher: string | null
  position: number
  /** When and by whom the book was put on this list */
  addedAt: string
  addedBy: { name: string; handle: string | null } | null
  /** Added by whoever is looking: they can take it off again */
  mine: boolean
  /** The web page it was found on (an article, a list), if any */
  source: { url: string; title: string | null } | null
  /** A short note by whoever keeps the list */
  note: string | null
  /** A link about this book (a bookshop, a review), set by whoever keeps the list */
  link: { url: string; title: string | null } | null
  /** Open Library work, when the book was found there */
  workId: string | null
}

/** A web page books on a list came from, with how many */
export interface ListSource {
  url: string
  title: string | null
  count: number
}

export interface ListView {
  id: string
  slug: string
  title: string
  description: string | null
  ownerId: string | null
  locationKind: LocationKind
  /** Shown on the owner's public profile page */
  isPublic: boolean
  /** Public coordinates: exact for public lists, ~500 m grid for private ones */
  latitude: number | null
  longitude: number | null
  locationName: string | null
  /** The web pages books on the list came from, most books first */
  sources: ListSource[]
  createdAt: string
  updatedAt: string | null
  entries: EntryView[]
  isOwner: boolean
  /** Owner or member: adds and takes off any book */
  canManage: boolean
  /** Anyone signed in may add books */
  open: boolean
  /** Owner first, then the members: for a public list, or for the people who keep it */
  team: TeamMember[]
}

export interface TeamMember {
  userId: string
  name: string
  handle: string | null
  isOwner: boolean
}

export interface ListSummary {
  id: string
  slug: string
  title: string
  locationKind: LocationKind
  locationName: string | null
  isPublic: boolean
  updatedAt: string | null
  bookCount: number
  covers: { title: string; coverUrl: string | null }[]
  /** Kept together with its owner: I am a member */
  shared: boolean
  description: string | null
  /** Anyone signed in may add books ("tips welkom") */
  open: boolean
  /** Who made it: on Ontdekken */
  owner?: { name: string; handle: string | null }
}

// Columns safe to send to any visitor
const LIST_COLUMNS =
  'id, share_url, name, description, user_id, location_kind, public_latitude, public_longitude, location_name, city, is_public, edit_mode, created_at, updated_at'

type Db = SupabaseClient

interface ListRow {
  id: string
  share_url: string
  name: string
  description: string | null
  user_id: string | null
  location_kind: string
  public_latitude: number | string | null
  public_longitude: number | string | null
  location_name: string | null
  city: string | null
  is_public: boolean | null
  edit_mode: string
  created_at: string
  updated_at: string | null
}

interface EntryRow {
  id: string
  position: number
  created_at: string
  added_by: string | null
  source_url: string | null
  source_title: string | null
  note: string | null
  link_url: string | null
  link_title: string | null
  book: {
    id: string
    title: string
    author: string | null
    openlibrary_work_id: string | null
    cover_url: string | null
    publication_year: number | null
    description: string | null
    publisher: string | null
  } | null
}

function num(v: number | string | null): number | null {
  if (v === null || v === undefined) return null
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : null
}

function cleanAuthor(author: string | null | undefined): string {
  if (!author || /^(unknown|onbekend)( author)?$/i.test(author)) return ''
  return author.replace(/^Published by /, '')
}

function mapList(row: ListRow, userId: string | null): Omit<ListView, 'entries' | 'sources' | 'team' | 'canManage'> {
  return {
    id: row.id,
    slug: row.share_url,
    title: row.name,
    description: row.description,
    ownerId: row.user_id,
    locationKind: row.location_kind === 'public' ? 'public' : 'private',
    latitude: num(row.public_latitude),
    longitude: num(row.public_longitude),
    locationName: row.location_name || row.city,
    isPublic: !!row.is_public,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isOwner: !!userId && row.user_id === userId,
    open: row.edit_mode === 'anyone_with_link',
  }
}

const ENTRY_COLUMNS =
  'id, position, created_at, added_by, source_url, source_title, note, link_url, link_title, book:books(id, title, author, openlibrary_work_id, cover_url, publication_year, description, publisher)'

type Person = { name: string; handle: string | null }

function mapEntries(rows: EntryRow[], people: Map<string, Person>, userId: string | null): EntryView[] {
  return rows
    .sort((a, b) => a.position - b.position)
    .flatMap(({ book, ...e }) => {
      if (!book) return []
      return [{
        id: e.id,
        bookId: book.id,
        title: book.title,
        author: cleanAuthor(book.author),
        coverUrl: book.cover_url,
        year: book.publication_year,
        description: book.description,
        publisher: book.publisher,
        position: e.position,
        addedAt: e.created_at,
        addedBy: (e.added_by && people.get(e.added_by)) || null,
        mine: !!userId && e.added_by === userId,
        source: e.source_url ? { url: e.source_url, title: e.source_title } : null,
        note: e.note,
        link: e.link_url ? { url: e.link_url, title: e.link_title } : null,
        workId: book.openlibrary_work_id,
      }]
    })
}

/** The fields the editor needs per book */
export function toEditorEntry(e: EntryView): EditorEntry {
  return { id: e.id, title: e.title, author: e.author, coverUrl: e.coverUrl, addedAt: e.addedAt }
}

/** "12 boeken · Oost, Amsterdam": for link previews */
export function describeList(list: ListView, locale: Locale = 'nl'): string {
  return [bookCount(list.entries.length, locale), list.locationName].filter(Boolean).join(' · ')
}

/**
 * A list with its books in one database round trip. The user id may be a
 * promise, so the session check runs at the same time as the query.
 */
export async function getList(
  db: Db,
  slug: string,
  userId: string | null | Promise<string | null>,
): Promise<ListView | null> {
  const [{ data: row }, uid] = await Promise.all([
    db
      .from('lists')
      .select(`${LIST_COLUMNS}, list_books(${ENTRY_COLUMNS})`)
      .eq('share_url', slug)
      .maybeSingle<ListRow & { list_books: EntryRow[] | null }>(),
    userId,
  ])
  if (!row) return null
  const list = mapList(row, uid)
  const locale = await nameLocale()
  const [people, team] = await Promise.all([contributors(db, row.id, uid, locale), teamOf(db, row.id, locale)])
  const entries = mapEntries(row.list_books ?? [], people, uid)
  const canManage = list.isOwner || (!!uid && team.some((m) => m.userId === uid))
  return { ...list, entries, sources: sourcesOf(entries), team, canManage }
}

/** The owner and members of a list, by name */
export async function teamOf(db: Db, listId: string, locale?: Locale): Promise<TeamMember[]> {
  const [{ data, error }, lang] = await Promise.all([db.rpc('list_team', { p_list_id: listId }), locale ?? nameLocale()])
  if (error) console.error('list_team failed', error)
  const rows = (data ?? []) as { user_id: string; handle: string | null; display_name: string | null; is_owner: boolean }[]
  return rows.map((r) => ({
    userId: r.user_id,
    name: r.display_name || r.handle || m[lang].someone,
    handle: r.handle,
    isOwner: r.is_owner,
  }))
}

/**
 * Names of who put the books on a list, by user id. The database gives them
 * for a public list or to its owner; anyone else gets none.
 */
async function contributors(db: Db, listId: string, userId: string | null, locale: Locale): Promise<Map<string, Person>> {
  const { data, error } = await db.rpc('list_contributors', { p_list_id: listId })
  if (error) console.error('list_contributors failed', error)
  const rows = (data ?? []) as { id: string; handle: string | null; display_name: string | null }[]
  return new Map(
    rows.map((u) => [
      u.id,
      { name: u.id === userId ? m[locale].you : u.display_name || u.handle || m[locale].someoneLower, handle: u.handle },
    ]),
  )
}

function sourcesOf(entries: EntryView[]): ListSource[] {
  const byUrl = new Map<string, ListSource>()
  for (const { source } of entries) {
    if (!source) continue
    const known = byUrl.get(source.url)
    if (known) {
      known.count++
      known.title ??= source.title
    } else byUrl.set(source.url, { ...source, count: 1 })
  }
  return [...byUrl.values()].sort((a, b) => b.count - a.count)
}

const SUMMARY_COLUMNS = `${LIST_COLUMNS}, list_books(count), covers:list_books(position, book:books(title, cover_url))`

type SummaryRow = ListRow & {
  list_books: { count: number }[]
  covers: { position: number; book: { title: string; cover_url: string | null } | null }[] | null
}

function toSummary(r: SummaryRow, userId: string | null): ListSummary {
  const { id, slug, title, description, locationKind, locationName, isPublic, updatedAt, open } = mapList(r, userId)
  return {
    id,
    slug,
    title,
    description,
    locationKind,
    locationName,
    isPublic,
    updatedAt,
    open,
    bookCount: r.list_books?.[0]?.count ?? 0,
    covers: (r.covers ?? []).flatMap((c) => (c.book ? [{ title: c.book.title, coverUrl: c.book.cover_url }] : [])),
    shared: !!userId && r.user_id !== userId,
  }
}

export async function getMyLists(db: Db, userId: string, { publicOnly = false } = {}): Promise<ListSummary[]> {
  // Lists I keep with others count as mine, except on my public page
  const { data: memberOf } = publicOnly
    ? { data: [] }
    : await db.from('list_members').select('list_id').eq('user_id', userId).returns<{ list_id: string }[]>()
  const shared = (memberOf ?? []).map((m) => m.list_id).filter((id) => /^[0-9a-f-]{36}$/.test(id))
  // Lists, book counts and up to four covers each, in one round trip
  let query = db.from('lists').select(SUMMARY_COLUMNS)
  query = shared.length ? query.or(`user_id.eq.${userId},id.in.(${shared.join(',')})`) : query.eq('user_id', userId)
  if (publicOnly) query = query.eq('is_public', true)
  const { data: rows } = await query
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('position', { referencedTable: 'covers' })
    .limit(4, { referencedTable: 'covers' })
    .returns<SummaryRow[]>()
  return (rows ?? []).map((r) => toSummary(r, userId))
}

/**
 * Ontdekken: public lists with books, recently changed first, with who made
 * them. Lists asking for tips come first.
 */
export async function getPublicLists(db: Db, userId: string | null, limit = 60): Promise<ListSummary[]> {
  const { data: rows, error } = await db
    .from('lists')
    .select(SUMMARY_COLUMNS)
    .eq('is_public', true)
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('position', { referencedTable: 'covers' })
    .limit(4, { referencedTable: 'covers' })
    .limit(limit)
    .returns<SummaryRow[]>()
  if (error) console.error('Public lists failed', error)
  const lists = (rows ?? []).map((r) => toSummary(r, userId)).filter((l) => l.bookCount > 0)
  if (!lists.length) return []

  const [{ data: owners }, locale] = await Promise.all([
    db.rpc('public_list_owners', { p_list_ids: lists.map((l) => l.id) }),
    nameLocale(),
  ])
  const byList = new Map(
    ((owners ?? []) as { list_id: string; handle: string | null; display_name: string | null }[]).map((o) => [
      o.list_id,
      { name: o.display_name || o.handle || m[locale].someone, handle: o.handle },
    ]),
  )
  return lists.map((l) => ({ ...l, owner: byList.get(l.id) }))
}

export function newSlug(): string {
  // Short, unguessable, URL-friendly
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

/** "Kookboeken 2026!" → "kookboeken-2026": a list's name in its readable address */
export function nameSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/, '') || 'lijst'
  )
}

/**
 * The readable names of an owner's public lists, by share slug. The same name
 * twice: the older list keeps it, the next gets -2, -3 …
 */
export async function publicNames(db: Db, ownerId: string): Promise<Map<string, string>> {
  const { data } = await db
    .from('lists')
    .select('share_url, name')
    .eq('user_id', ownerId)
    .eq('is_public', true)
    .order('created_at')
    .returns<{ share_url: string; name: string }[]>()
  const taken = new Map<string, number>()
  const names = new Map<string, string>()
  for (const l of data ?? []) {
    const base = nameSlug(l.name)
    const n = (taken.get(base) ?? 0) + 1
    taken.set(base, n)
    names.set(l.share_url, n === 1 ? base : `${base}-${n}`)
  }
  return names
}

/**
 * A short readable address for a public list of someone with a page:
 * /justus/kookboeken. Lists that are not public keep /l/<code> only, so
 * their address cannot be guessed.
 */
export async function readablePath(db: Db, list: Pick<ListView, 'slug' | 'isPublic' | 'ownerId' | 'team'>): Promise<string | null> {
  const handle = list.team.find((m) => m.isOwner)?.handle
  if (!list.isPublic || !list.ownerId || !handle) return null
  const name = (await publicNames(db, list.ownerId)).get(list.slug)
  return name ? `/${handle}/${name}` : null
}

/** A list's code by the long code it had before short codes, or null */
export async function slugByLegacy(db: Db, legacy: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(legacy)) return null
  const { data } = await db.from('lists').select('share_url').eq('legacy_share_url', legacy.toLowerCase()).maybeSingle<{ share_url: string }>()
  return data?.share_url ?? null
}

/** The share slug of an owner's public list by its readable name, or null */
export async function slugByName(db: Db, ownerId: string, name: string): Promise<string | null> {
  for (const [slug, n] of await publicNames(db, ownerId)) if (n === name) return slug
  return null
}

/** A list as the command line shows it in an overview */
export function summaryJson(l: ListSummary) {
  return {
    slug: l.slug,
    title: l.title,
    description: l.description,
    bookCount: l.bookCount,
    isPublic: l.isPublic,
    tipsWelcome: l.open,
    shared: l.shared,
    location: l.locationName,
    updatedAt: l.updatedAt,
    ...(l.owner ? { owner: l.owner } : {}),
  }
}
