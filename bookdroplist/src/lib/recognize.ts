import 'server-only'
import sharp from 'sharp'
import { resolveWork } from './works'
import { normalize, repairTitle, sameTitle } from './text'
import { streamArray } from './gemini'
import type { RecognizedBook } from './types'

// Photos of books to titles and authors.
//
// Each photo is read whole, and a large photo also in overlapping tiles,
// all at once: a tile shows thin spines at a higher effective resolution, so
// books the whole photo misses are found there, while the whole photo keeps
// the context. Books arrive one by one as the model writes them, and a book
// seen twice (in the whole photo and a tile, or in two photos) counts once.

const PROMPT = `The image shows books: spines on a shelf, a stack, or covers.
Go through it systematically: shelf by shelf, left to right (top to bottom for a stack), and list every physical book whose title you can read, even partly. Read vertical and upside-down text too.

For each book:
- spine: all the text you can read on that one book, as printed, in reading order
- title: the book's title as printed. Keep volume numbers ("Band 2", "II", "Erzählungen 1"). Leave out the author's name, the series name and series numbers.
- author: the author(s) as printed; for an edited book the editor without "(Hrsg.)", "(ed.)" or "red."; "" when no name is on the book
- confidence: 0.9-1.0 when title and author are clearly readable; 0.5-0.8 when partly hidden or blurry; below 0.5 when you are unsure

Rules:
- A publisher or imprint (Penguin, Suhrkamp, De Arbeiderspers, dtv, UTB, rororo, Reclam, Vintage, …), a series name and number ("stw 998", "UTB 1136"), a price sticker or a library label is never the title or the author.
- Write text in its own language, as printed; do not translate.
- Your knowledge of real books may complete a word that is partly hidden, but never invent a book whose text you cannot see, and never guess from colours or shapes.
- One entry per physical book; two copies are two entries. Never combine text from neighbouring books.
- Skip books with no readable text.

Answer with a JSON array of these objects, in the order of the books.`

const TILE_NOTE = `\nThis image is a crop of a larger photo. Books cut off at an edge: include them only when their title is readable here.`

const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      spine: { type: 'string' },
      title: { type: 'string' },
      author: { type: 'string' },
      confidence: { type: 'number' },
    },
    required: ['spine', 'title', 'author', 'confidence'],
  },
}

export interface Read {
  title: string
  author: string
  confidence: number
}

interface RawRead {
  spine?: string
  title?: string
  author?: string
  confidence?: number
}

/** Volume and series numbers in a title: "Erzählungen 2", "In Nacht und Eis II" */
const VOLUME = /^(?:\d{1,3}|[ivx]{2,4})$/
function volumes(title: string): string {
  const words = normalize(title).split(' ')
  // A lone "I", "V" or "X" counts only at the end: "In Nacht und Eis I", not "I Am Pilgrim"
  return words.filter((w, i) => VOLUME.test(w) || (i === words.length - 1 && i > 0 && /^[ivx]$/.test(w))).join(' ')
}

function clean(raw: RawRead): Read | null {
  const title = (raw.title ?? '').replace(/\s+/g, ' ').trim()
  if (title.length < 2) return null
  return {
    title: title.slice(0, 300),
    author: (raw.author ?? '')
      .replace(/\s*\((?:hrsg|ed|eds|red)\.?\)\s*/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200),
    confidence: Math.max(0, Math.min(1, Number(raw.confidence) || 0)),
  }
}

/**
 * The same physical book read twice: in the whole photo and a tile, or a
 * title cut off at a tile's edge. Volume numbers must agree, so "Erzählungen 1"
 * and "Erzählungen 2" stay two books.
 */
export function sameRead(a: Read, b: Read): boolean {
  const ta = normalize(a.title).split(' ').filter(Boolean)
  const tb = normalize(b.title).split(' ').filter(Boolean)
  const isVolume = (w: string) => VOLUME.test(w) || /^[ivx]$/.test(w)
  const va = volumes(a.title)
  const vb = volumes(b.title)
  if (va && vb && va !== vb) return false
  const wa = ta.filter((w) => !isVolume(w))
  const wb = new Set(tb.filter((w) => !isVolume(w)))
  if (!wa.length || !wb.size) return false
  const shared = wa.filter((w) => wb.has(w)).length
  if (shared / Math.min(wa.length, wb.size) < 0.8) return false
  // Different authors on both: two books with the same title
  const sa = normalize(a.author).split(' ').filter((w) => w.length > 2)
  const sb = new Set(normalize(b.author).split(' ').filter((w) => w.length > 2))
  return !sa.length || !sb.size || sa.some((w) => sb.has(w))
}

/** Overlapping crops of a large photo, as JPEG; none for a small one */
async function tiles(image: Buffer): Promise<Buffer[]> {
  const { width = 0, height = 0 } = await sharp(image).metadata()
  const long = Math.max(width, height)
  if (long < 1400) return []
  // A wide shelf splits into columns (spines stand upright), a tall stack or
  // a bookcase into rows, a large square photo both ways
  const ratio = width / height
  const [cols, rows] = ratio >= 2.2 ? [3, 1] : ratio >= 1.3 ? [2, 1] : ratio <= 1 / 1.3 ? [1, 2] : long >= 1800 ? [2, 2] : [1, 1]
  if (cols * rows === 1) return []
  const OVERLAP = 0.2
  const tw = Math.round(width / (cols - (cols - 1) * OVERLAP))
  const th = Math.round(height / (rows - (rows - 1) * OVERLAP))
  const crops: Promise<Buffer>[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const left = Math.min(width - tw, Math.round(c * tw * (1 - OVERLAP)))
      const top = Math.min(height - th, Math.round(r * th * (1 - OVERLAP)))
      crops.push(sharp(image).extract({ left, top, width: tw, height: th }).jpeg({ quality: 90 }).toBuffer())
    }
  }
  return Promise.all(crops)
}

async function readImage(data: Buffer, mimeType: string, onRead: (r: Read) => void, tile = false): Promise<void> {
  await streamArray<RawRead>({
    parts: [{ inlineData: { data: data.toString('base64'), mimeType } }, { text: tile ? PROMPT + TILE_NOTE : PROMPT }],
    schema: SCHEMA,
    media: true,
    onItem: (raw) => {
      const r = clean(raw)
      if (r) onRead(r)
    },
  })
}

/**
 * Photos in, what they say out: every readable book once, handed to onRead
 * as soon as it is read. Throws only when no photo could be read at all.
 */
export async function readPhotos(files: File[], onRead: (r: Read) => void): Promise<Read[]> {
  const reads: Read[] = []
  // Each pass (a whole photo or a tile) may list a book once per copy;
  // another pass finding it again adds nothing
  const add = () => {
    const mine: Read[] = []
    return (r: Read) => {
      if (reads.some((o) => !mine.includes(o) && sameRead(o, r))) return
      mine.push(r)
      reads.push(r)
      onRead(r)
    }
  }

    const jobs: Promise<void>[] = []
  for (const file of files) {
    const data = Buffer.from(await file.arrayBuffer())
    jobs.push(readImage(data, file.type || 'image/jpeg', add()))
    // Tiles cost a call each: only for one or two photos
    if (files.length <= 2) {
      const crops = await tiles(data).catch(() => [])
      for (const crop of crops) jobs.push(readImage(crop, 'image/jpeg', add(), true))
    }
  }

  const results = await Promise.allSettled(jobs)
  const failed = results.filter((r) => r.status === 'rejected')
  failed.forEach((f) => console.error('Reading a photo failed:', (f as PromiseRejectedResult).reason))
  if (failed.length === results.length) throw (failed[0] as PromiseRejectedResult).reason
  return reads
}

/** A read before matching: shown at once, filled in when its match arrives */
export function unmatched(r: Read, key: string): RecognizedBook {
  return {
    key,
    workId: null,
    title: r.title,
    author: r.author,
    coverUrl: null,
    year: null,
    readTitle: r.title,
    readAuthor: r.author,
    confidence: r.confidence,
  }
}

const MATCH_TIMEOUT = 9000

/** Surname-level agreement between the author read and the author found */
function authorAgrees(read: string, found: string): boolean {
  const a = normalize(read).split(' ').filter((w) => w.length > 2)
  const b = normalize(found)
  return a.some((w) => b.includes(w))
}

/**
 * A read matched to a book in Open Library, Google Books or Inventaire. Its
 * confidence is the read's, lowered when the match is doubtful, so a wrong
 * match is not ticked on its own.
 */
export async function matchRead(r: Read, key: string): Promise<RecognizedBook> {
  const work = await Promise.race([
    resolveWork(r.title, r.author || undefined),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), MATCH_TIMEOUT)),
  ])
  if (!work) return { ...unmatched(r, key), confidence: Math.min(r.confidence, 0.5) }

  const titleOk = sameTitle(work.title, r.title)
  const authorOk = !r.author || !work.author || authorAgrees(r.author, work.author)
  // "Summary of …", "Study guide": companions, not the book
  const companion = /^(summary|analysis|study guide|workbook|samenvatting)\b/i.test(work.title)
  // Another author: another book. A different title with the same author is
  // usually a translation (the search also matches edition titles); without
  // an author to confirm it, it stays unticked.
  if (!authorOk || companion) return { ...unmatched(r, key), confidence: Math.min(r.confidence, 0.5) }
  const confidence = titleOk || r.author ? r.confidence : Math.min(r.confidence, 0.55)
  // Open Library often keeps all volumes as one work: a volume of its own
  // stays apart, as printed, so part 1 and part 2 are two books
  const volume = volumes(r.title)
  const ownVolume = !!volume && volume !== volumes(work.title)

  return {
    key,
    workId: ownVolume ? null : work.workId,
    // A translation keeps the title as printed on this copy; the work id links them
    title: titleOk && !ownVolume ? repairTitle(work.title, r.title) : r.title,
    author: work.author || r.author,
    coverUrl: work.coverUrl,
    year: work.year,
    isbn: work.isbn ?? null,
    readTitle: r.title,
    readAuthor: r.author,
    confidence,
  }
}
