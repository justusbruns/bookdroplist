// Shapes shared by the server (API routes, pages) and the browser components.
import type { Status } from './status'

export type EditMode = 'owner' | 'anyone_with_link'
export type LocationKind = 'private' | 'public'
export type AutoKind = 'have' | 'want'

/** A book as found in Open Library (or typed in), before it is saved */
export interface WorkCandidate {
  /** Open Library work id, e.g. "OL45883W"; null when not found */
  workId: string | null
  title: string
  author: string
  coverUrl: string | null
  year: number | null
  /** Set when found through a scanned or typed ISBN */
  isbn?: string | null
}

/** A book read from a photo, matched to a work where possible */
export interface RecognizedBook extends WorkCandidate {
  /** Stable key for the checklist */
  key: string
  /** What the photo said, before matching */
  readTitle: string
  readAuthor: string
  confidence: number
}

/** A line from /api/recognize: all reads first, then one per matched book */
export type RecognizeEvent = { type: 'read'; books: RecognizedBook[] } | { type: 'match'; book: RecognizedBook }

/** One book on a list, as the editor shows it */
export interface EditorEntry {
  id: string
  title: string
  author: string
  coverUrl: string | null
  ownStatus: Status | null
  price: number | null
}

/** One row from the search_nearby database function */
export interface SearchResult {
  entry_id: string
  title: string
  author: string | null
  cover_url: string | null
  status: string
  price: number | null
  list_slug: string
  list_name: string
  location_kind: LocationKind
  latitude: number
  longitude: number
  location_name: string | null
  distance_km: number | null
  cycling_minutes: number | null
}

/** One row from the my_incoming_requests database function */
export interface IncomingRequest {
  id: string
  message: string
  created_at: string
  handled_at: string | null
  requester_email: string
  requester_name: string | null
  list_slug: string
  list_name: string
  book_title: string
  status: string
}

/** Extra information shown when a book is opened */
export interface BookDetails {
  blurb: { text: string; source: string | null; url: string | null } | null
  /** From Wikidata, in Dutch where possible */
  genres: string[]
  /** From Open Library (English), only when there is no genre */
  subjects: string[]
  publisher: string | null
  openLibraryUrl: string | null
}
