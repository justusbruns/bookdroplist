import 'server-only'
import sharp from 'sharp'
import { resolveWork } from './works'
import { nearWord, normalize, repairTitle } from './text'
import { streamArray } from './gemini'
import type { RecognizedBook } from './types'

// Photos of books to titles and authors.
//
// Each photo is read whole, and a large photo also in overlapping tiles,
// all at once: a tile shows thin spines at a higher effective resolution, so
// books the whole photo misses are found there, while the whole photo keeps
// the context. Books arrive one by one as the model writes them, and a book
// seen twice (in the whole photo and a tile, or in two photos) counts once.

const PROMPT = `The image shows books, in one of two ways:
- physical books: spines on a shelf, a stack, or covers. Go through it systematically: shelf by shelf, left to right (top to bottom for a stack), and list every book whose title you can read, even partly. Read vertical and upside-down text too.
- text that names books: a screenshot or photo of a list, an article, a post or message, a web page, a page of a book or magazine, a handwritten note. Go through it top to bottom and list every book the text names (novels, non-fiction, poetry, comics; not films, series, songs or magazines), also when it names the same book again further on: list it once.

For each book:
- spine: for a physical book, all the text you can read on that one book, as printed, in reading order; for a book named in text, the words of the text that name it
- title: the book's title as printed. Keep volume numbers ("Band 2", "II", "Erzählungen 1"); count the strokes of a Roman numeral carefully (I, II, III). Leave out the author's name, the series name and series numbers.
  When the spine is cut off by the edge of the image or hidden, and the visible part clearly identifies a real book you know (with its neighbours, author or series as context), give the full title; otherwise give the visible part only.
- author: the author(s) as printed; for an edited book the editor without "(Hrsg.)", "(ed.)" or "red."; "" when no name is on the book. For a book named in text: the author the text gives; when it gives none and the title clearly identifies one well-known book, that book's author (with a lower confidence), else ""
- cut_off: true when the book (or the line of text naming it) runs off the edge of the image, so part of its text is outside the image
- confidence: 0.9-1.0 when title and author are clearly readable; 0.5-0.8 when partly hidden or blurry, or completed from your knowledge; below 0.5 when you are unsure

Rules:
- A publisher or imprint (Penguin, Suhrkamp, De Arbeiderspers, dtv, UTB, rororo, Reclam, Vintage, …), a series name and number ("stw 998", "UTB 1136"), a price sticker or a library label is never the title or the author.
- Write text in its own language, as printed; do not translate.
- Your knowledge of real books may complete a word that is partly hidden, but never invent a book whose text you cannot see, and never guess from colours or shapes.
- One entry per physical book; two copies are two entries. Never combine text from neighbouring books.
- In text, a title is often in italics, quotes or bold, or follows "by" / "van" / "von" with the author; keep the title only, without the quote marks.
- Skip books with no readable text.

Answer with a JSON array of these objects, in the order of the books.`

const TILE_NOTE = `\nThis image is a crop of a larger image. Books, or lines of text, cut off at an edge: include them only when their title is readable here.`

const SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      spine: { type: 'string' },
      title: { type: 'string' },
      author: { type: 'string' },
      confidence: { type: 'number' },
      cut_off: { type: 'boolean' },
    },
    required: ['spine', 'title', 'author', 'confidence', 'cut_off'],
  },
}

export interface Read {
  title: string
  author: string
  confidence: number
  /** Runs off the edge of the photo: another photo of that side reads it whole */
  cutOff?: boolean
}

interface RawRead {
  cut_off?: boolean
  spine?: string
  title?: string
  author?: string
  confidence?: number
}

/** Volume and series numbers in a title: "Erzählungen 2", "In Nacht und Eis II" */
const VOLUME = /^(?:\d{1,3}|[ivx]{2,4})$/
const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10 }
/** "iv" → "4", "12" → "12": volume 1 and volume I are the same */
function arabic(w: string): string {
  if (/^\d+$/.test(w)) return String(Number(w))
  let n = 0
  for (let i = 0; i < w.length; i++) {
    const v = ROMAN[w[i]]
    n += v < (ROMAN[w[i + 1]] ?? 0) ? -v : v
  }
  return String(n)
}
function volumes(title: string): string {
  const words = normalize(title).split(' ')
  // A lone "I", "V" or "X" counts only at the end: "In Nacht und Eis I", not "I Am Pilgrim"
  return words
    .filter((w, i) => VOLUME.test(w) || (i === words.length - 1 && i > 0 && /^[ivx]$/.test(w)))
    .map(arabic)
    .join(' ')
}

function clean(raw: RawRead): Read | null {
  // "...PEROR PENGUINS": the dots only say the spine was cut off
  const title = (raw.title ?? '')
    .replace(/^(?:\.{2,}|…)\s*|\s*(?:\.{2,}|…)$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  // Two letters ("ht") are a scrap of a spine, not a title; so is a vague
  // fragment without an author ("ght", "ht Crow")
  const confidence = Math.max(0, Math.min(1, Number(raw.confidence) || 0))
  if ((title.match(/\p{L}|\p{N}/gu) ?? []).length < 3) return null
  if (confidence < 0.35 && !(raw.author ?? '').trim()) return null
  return {
    title: title.slice(0, 300),
    author: (raw.author ?? '')
      .replace(/\s*\((?:hrsg|ed|eds|red)\.?\)\s*/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200),
    confidence,
    cutOff: raw.cut_off === true,
  }
}

/**
 * The same physical book read twice: in the whole photo and a tile, or a
 * title cut off at a tile's edge. Volume numbers must agree, so "Erzählungen 1"
 * and "Erzählungen 2" stay two books.
 */
export function sameRead(a: Read, b: Read): boolean {
  // A single letter is a cut-off scrap ("D Höhlen im Ste"), unless it is a volume
  const ta = normalize(a.title).split(' ').filter((w) => w.length > 1 || /^[ivx\d]$/.test(w))
  const tb = normalize(b.title).split(' ').filter((w) => w.length > 1 || /^[ivx\d]$/.test(w))
  const isVolume = (w: string) => VOLUME.test(w) || /^[ivx]$/.test(w)
  const va = volumes(a.title)
  const vb = volumes(b.title)
  if (va && vb && va !== vb) return false
  const wa = ta.filter((w) => !isVolume(w))
  const wb = tb.filter((w) => !isVolume(w))
  if (!wa.length || !wb.length) return false
  // A word cut off at a tile's edge ("Höhlen", "EROR") still counts
  // A misread ending ("Steine", "Steinhaus") too
  const like = (x: string, y: string) => {
    if (x === y) return true
    const short = Math.min(x.length, y.length)
    if (short >= 2 && (x.startsWith(y) || y.startsWith(x))) return true
    if (short >= 3 && (x.endsWith(y) || y.endsWith(x))) return true
    let p = 0
    while (p < short && x[p] === y[p]) p++
    return p >= 4 && p >= short - 2
  }
  const shared = wa.filter((w) => wb.some((x) => like(w, x))).length
  if (shared / Math.min(wa.length, wb.length) < 0.8) return false
  // The very same title: the same book, even when the author was read
  // differently ("Grassi" and "Grube", or a neighbour's name on a slanted
  // shelf). Two copies are found within one pass, which never merges.
  if (wa.join(' ') === wb.join(' ')) return true
  // Different authors on both: two books with the same title. A misread or
  // cut-off name ("SONNLI") still agrees on its first letters.
  const sa = normalize(a.author).split(' ').filter((w) => w.length > 2)
  const sb = normalize(b.author).split(' ').filter((w) => w.length > 2)
  return !sa.length || !sb.length || sa.some((w) => sb.some((x) => like(w, x) || w.slice(0, 4) === x.slice(0, 4)))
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

/**
 * A second, slower and more thorough model reads each whole photo alongside:
 * the fast model shows the first books within two seconds, the second adds
 * what it missed (on the test shelves: 95-97% alone, 100% together).
 */
const SECOND_MODEL = process.env.RECOGNIZE_SECOND_MODEL ?? 'gemini-4-hydrogen'

async function readImage(data: Buffer, mimeType: string, onRead: (r: Read) => void, tile = false, model?: string): Promise<void> {
  await streamArray<RawRead>({
    model,
    parts: [{ inlineData: { data: data.toString('base64'), mimeType } }, { text: tile ? PROMPT + TILE_NOTE : PROMPT }],
    schema: SCHEMA,
    media: true,
    onItem: (raw) => {
      const r = clean(raw)
      // A tile's edges cut through the photo, not past its edge
      if (r) onRead(tile ? { ...r, cutOff: false } : r)
    },
  })
}

/** r read more of the book than o did, or read it much more surely */
function fuller(r: Read, o: Read): boolean {
  const size = (x: Read) => normalize(`${x.title} ${x.author}`).length
  return (size(r) > size(o) && r.confidence >= o.confidence - 0.1) || r.confidence > o.confidence + 0.2
}

/**
 * Photos in, what they say out: every readable book once, handed to onRead
 * as soon as it is read; again, with the read it replaces, when a later pass
 * read it more fully. Throws only when no photo could be read at all.
 */
export async function readPhotos(files: File[], onRead: (r: Read, replaces?: Read) => void): Promise<Read[]> {
  const reads: Read[] = []
  const passOf = new Map<Read, number>()
  // Each pass (a whole photo, a tile, the second model) may list a book once
  // per copy; another pass finding it again adds nothing, unless it read
  // more of it: then its read replaces the earlier one
  let passes = 0
  const add = () => {
    const pass = passes++
    return (r: Read) => {
      const i = reads.findIndex((o) => passOf.get(o) !== pass && sameRead(o, r))
      if (i < 0) {
        passOf.set(r, pass)
        reads.push(r)
        return onRead(r)
      }
      const o = reads[i]
      if (!fuller(r, o)) return
      passOf.set(r, passOf.get(o)!)
      passOf.delete(o)
      reads[i] = r
      onRead(r, o)
    }
  }

  const jobs: Promise<void>[] = []
  for (const file of files) {
    const data = Buffer.from(await file.arrayBuffer())
    jobs.push(readImage(data, file.type || 'image/jpeg', add()))
    if (SECOND_MODEL && SECOND_MODEL !== 'off') jobs.push(readImage(data, file.type || 'image/jpeg', add(), false, SECOND_MODEL))
    // Tiles cost a call each: only for one or two photos
    if (files.length <= 2 && process.env.RECOGNIZE_TILES !== 'off') {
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
    cutOff: r.cutOff,
  }
}

const MATCH_TIMEOUT = 9000

/**
 * How the title found relates to the title read. "same": one holds (nearly)
 * all words of the other, so subtitles and cut-off reads fit. "other": they
 * share words but differ, like another volume of a series ("Die Höhlenkinder
 * im Steinhaus" against "Die Höhlenkinder im Heimlichen Grund"). "unrelated":
 * no words in common, usually a translation found through its editions.
 */
export function titleFit(read: string, found: string): 'same' | 'other' | 'unrelated' {
  if (!titleWords(read).length || !titleWords(found).length) return normalize(read) === normalize(found) ? 'same' : 'unrelated'
  if (coverage(read, found) >= 0.8 || coverage(found, read) >= 0.8) return 'same'
  return coverage(read, found) > 0 ? 'other' : 'unrelated'
}

const titleWords = (s: string) => normalize(s).split(' ').filter((w) => w.length > 2 && !VOLUME.test(w))

/** The share of a's title words that are also in b */
function coverage(a: string, b: string): number {
  const wa = titleWords(a)
  const wb = titleWords(b)
  return wa.length ? wa.filter((w) => wb.some((x) => nearWord(w, x))).length / wa.length : 0
}

/**
 * Nothing (right) found: the book as read. A clear read with an author stays
 * ticked, since plenty of real books are in no catalogue; a vague one does not.
 */
function asRead(r: Read, key: string): RecognizedBook {
  return { ...unmatched(r, key), confidence: r.author && r.confidence >= 0.9 ? r.confidence : Math.min(r.confidence, 0.5) }
}

/** Surname-level agreement between the author read and the author found, a misread letter allowed */
export function authorAgrees(read: string, found: string): boolean {
  const a = normalize(read).split(' ').filter((w) => w.length > 2)
  const b = normalize(found)
  const words = b.split(' ')
  return a.some((w) => b.includes(w) || words.some((x) => nearWord(w, x)))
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
  if (!work) return asRead(r, key)

  const fit = titleFit(r.title, work.title)
  const titleOk = fit === 'same'
  const authorOk = !r.author || !work.author || authorAgrees(r.author, work.author)
  // "Summary of …", "Study guide": companions, not the book
  const companion = /^(summary|analysis|study guide|workbook|samenvatting)\b/i.test(work.title)
  // Another author: another book. A wholly different title with the same
  // author is usually a translation (the search also matches edition titles);
  // without an author to confirm it, it stays unticked.
  // A title that shares words but differs is another book of the same author or series.
  if (!authorOk || companion || fit === 'other') return asRead(r, key)
  const confidence = titleOk || r.author ? r.confidence : Math.min(r.confidence, 0.55)
  // Open Library often keeps all volumes as one work: a volume of its own
  // stays apart, as printed, so part 1 and part 2 are two books
  const volume = volumes(r.title)
  // An omnibus ("Im Heimlichen Grund / Im Pfahlbau / Im Steinhaus") found for
  // one of its books: that book stands on the shelf, not the omnibus
  const omnibus = work.title.split(/\s[/;]\s/).length > 1 && coverage(work.title, r.title) < 0.8
  const ownVolume = (!!volume && volume !== volumes(work.title)) || omnibus

  return {
    key,
    workId: ownVolume ? null : work.workId,
    // A translation keeps the title as printed on this copy; the work id links them
    // The same words: as printed ("Auf großer Fahrt", not "Auf grosser fahrt")
    title: titleOk && !ownVolume && normalize(work.title) !== normalize(r.title) ? repairTitle(work.title, r.title) : r.title,
    author: work.author || r.author,
    coverUrl: omnibus ? null : work.coverUrl,
    year: work.year,
    isbn: ownVolume ? null : (work.isbn ?? null),
    readTitle: r.title,
    readAuthor: r.author,
    confidence,
    cutOff: r.cutOff,
  }
}
