// Shapes shared by the server (API routes, pages) and the browser components.
export type LocationKind = 'private' | 'public'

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
  /** Runs off the edge of the photo */
  cutOff?: boolean
}

/** A line from /api/recognize or /api/import: books as they are read, then each again once matched */
export type RecognizeEvent =
  | { type: 'read'; books: RecognizedBook[] }
  | { type: 'match'; book: RecognizedBook }
  /** A book read more fully by a later pass: its row shows the new read until matched */
  | { type: 'reread'; book: RecognizedBook }
  /** From a link or text: a name for the list (the page's title) */
  | { type: 'source'; title: string | null; url: string | null }
  /** Nothing could be read; the message is for the user */
  | { type: 'error'; message: string }

/** One book on a list, as the editor shows it */
export interface EditorEntry {
  id: string
  title: string
  author: string
  coverUrl: string | null
  addedAt: string
}

/** A list's short description, shown with its name: one line, like a tweet */
export const DESCRIPTION_MAX = 140
