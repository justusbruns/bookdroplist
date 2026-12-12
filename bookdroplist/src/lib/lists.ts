import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isStatus, STATUS_LABEL, type Status } from './status'
import { bookCount } from './text'
import type { AutoKind, EditMode, EditorEntry, LocationKind } from './types'

export interface EntryView {
  id: string
  bookId: string
  title: string
  author: string
  coverUrl: string | null
  year: number | null
  description: string | null
  publisher: string | null
  /** Status as shown: the entry's own, or the list default */
  status: Status
  /** Only set when it differs from the list default */
  ownStatus: Status | null
  price: number | null
  position: number
  lastSeenAt: string | null
}

export interface ListView {
  id: string
  slug: string
  title: string
  description: string | null
  ownerId: string | null
  defaultStatus: Status
  editMode: EditMode
  locationKind: LocationKind
  autoKind: AutoKind | null
  /** Shown on the owner's public profile page */
  isPublic: boolean
  /** Public coordinates: exact for public lists, ~500 m grid for private ones */
  latitude: number | null
  longitude: number | null
  locationName: string | null
  createdAt: string
  updatedAt: string | null
  entries: EntryView[]
  isOwner: boolean
  canEdit: boolean
}

export interface ListSummary {
  id: string
  slug: string
  title: string
  defaultStatus: Status
  locationKind: LocationKind
  editMode: EditMode
  autoKind: AutoKind | null
  locationName: string | null
  isPublic: boolean
  updatedAt: string | null
  bookCount: number
  covers: { title: string; coverUrl: string | null }[]
}

// Columns safe to send to any visitor
const LIST_COLUMNS =
  'id, share_url, name, description, user_id, default_status, edit_mode, location_kind, auto_kind, public_latitude, public_longitude, location_name, city, is_public, created_at, updated_at'

type Db = SupabaseClient

interface ListRow {
  id: string
  share_url: string
  name: string
  description: string | null
  user_id: string | null
  default_status: string
  edit_mode: string
  location_kind: string
  auto_kind: string | null
  public_latitude: number | string | null
  public_longitude: number | string | null
  location_name: string | null
  city: string | null
  is_public: boolean | null
  created_at: string
  updated_at: string | null
}

interface EntryRow {
  id: string
  position: number
  status: string | null
  price: number | string | null
  last_seen_at: string | null
  book: {
    id: string
    title: string
    author: string | null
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

function mapList(row: ListRow, userId: string | null): Omit<ListView, 'entries'> {
  const defaultStatus: Status = isStatus(row.default_status) ? row.default_status : 'have'
  const isOwner = !!userId && row.user_id === userId
  const editMode: EditMode = row.edit_mode === 'anyone_with_link' ? 'anyone_with_link' : 'owner'
  return {
    id: row.id,
    slug: row.share_url,
    title: row.name,
    description: row.description,
    ownerId: row.user_id,
    defaultStatus,
    editMode,
    locationKind: row.location_kind === 'public' ? 'public' : 'private',
    autoKind: row.auto_kind === 'have' || row.auto_kind === 'want' ? row.auto_kind : null,
    latitude: num(row.public_latitude),
    longitude: num(row.public_longitude),
    locationName: row.location_name || row.city,
    isPublic: !!row.is_public,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isOwner,
    canEdit: isOwner || (!!userId && editMode === 'anyone_with_link'),
  }
}

const ENTRY_COLUMNS =
  'id, position, status, price, last_seen_at, book:books(id, title, author, cover_url, publication_year, description, publisher)'

function mapEntries(rows: EntryRow[], defaultStatus: Status): EntryView[] {
  return rows
    .sort((a, b) => a.position - b.position)
    .flatMap(({ book, ...e }) => {
      if (!book) return []
      const own = isStatus(e.status) ? e.status : null
      return [{
        id: e.id,
        bookId: book.id,
        title: book.title,
        author: cleanAuthor(book.author),
        coverUrl: book.cover_url,
        year: book.publication_year,
        description: book.description,
        publisher: book.publisher,
        status: own ?? defaultStatus,
        ownStatus: own && own !== defaultStatus ? own : null,
        price: num(e.price),
        position: e.position,
        lastSeenAt: e.last_seen_at,
      }]
    })
}

/** The fields the editor needs per book */
export function toEditorEntry(e: EntryView): EditorEntry {
  return { id: e.id, title: e.title, author: e.author, coverUrl: e.coverUrl, ownStatus: e.ownStatus, price: e.price }
}

/** "12 boeken · Te leen · Oost, Amsterdam": for link previews */
export function describeList(list: ListView): string {
  return [bookCount(list.entries.length), STATUS_LABEL[list.defaultStatus], list.locationName].filter(Boolean).join(' · ')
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
  return { ...list, entries: mapEntries(row.list_books ?? [], list.defaultStatus) }
}

export async function getMyLists(db: Db, userId: string, { publicOnly = false } = {}): Promise<ListSummary[]> {
  // Lists, book counts and up to four covers each, in one round trip
  let query = db
    .from('lists')
    .select(`${LIST_COLUMNS}, list_books(count), covers:list_books(position, book:books(title, cover_url))`)
    .eq('user_id', userId)
  if (publicOnly) query = query.eq('is_public', true)
  const { data: rows } = await query
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('position', { referencedTable: 'covers' })
    .limit(4, { referencedTable: 'covers' })
    .returns<
      (ListRow & {
        list_books: { count: number }[]
        covers: { position: number; book: { title: string; cover_url: string | null } | null }[] | null
      })[]
    >()

  return (rows ?? []).map((r) => {
    const { id, slug, title, defaultStatus, locationKind, editMode, autoKind, locationName, isPublic, updatedAt } = mapList(r, userId)
    return {
      id,
      slug,
      title,
      defaultStatus,
      locationKind,
      editMode,
      autoKind,
      locationName,
      isPublic,
      updatedAt,
      bookCount: r.list_books?.[0]?.count ?? 0,
      covers: (r.covers ?? []).flatMap((c) => (c.book ? [{ title: c.book.title, coverUrl: c.book.cover_url }] : [])),
    }
  })
}

export function newSlug(): string {
  // Short, unguessable, URL-friendly
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}
