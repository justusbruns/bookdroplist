import 'server-only'
import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from '@google/generative-ai'
import { resolveWork, type WorkCandidate } from './works'

export interface RecognizedBook extends WorkCandidate {
  /** Stable key for the checklist */
  key: string
  /** What the photo said, before matching */
  readTitle: string
  readAuthor: string
  confidence: number
}

const MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest'

const PROMPT = `You see a photo of books: spines on a shelf, a stack, or covers.
List every physical book whose title you can actually read.
For each book give:
- title: the title as printed (no series name, no "by")
- author: the author as printed, or "" if not visible
- confidence: 0.0-1.0, how sure you are that title and author belong to this one book
Rules: one entry per physical book; never combine text from two books; skip books you cannot read; do not guess titles from colours or shapes.`

const SCHEMA: ResponseSchema = {
  type: SchemaType.ARRAY,
  items: {
    type: SchemaType.OBJECT,
    properties: {
      title: { type: SchemaType.STRING },
      author: { type: SchemaType.STRING },
      confidence: { type: SchemaType.NUMBER },
    },
    required: ['title', 'author', 'confidence'],
  },
}

interface Read {
  title: string
  author: string
  confidence: number
}

async function readImage(file: File): Promise<Read[]> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured')
  const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
    model: MODEL,
    generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA, temperature: 0.1 },
  })
  const data = Buffer.from(await file.arrayBuffer()).toString('base64')
  const result = await model.generateContent([PROMPT, { inlineData: { data, mimeType: file.type || 'image/jpeg' } }])
  const parsed = JSON.parse(result.response.text()) as Read[]
  return parsed
    .filter((b) => b && typeof b.title === 'string' && b.title.trim().length > 1)
    .map((b) => ({
      title: b.title.trim(),
      author: (b.author || '').trim(),
      confidence: Math.max(0, Math.min(1, Number(b.confidence) || 0)),
    }))
}

function words(s: string): string[] {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 2)
}

/** Roughly the same title (OCR noise, subtitles), not a translation */
function sameTitle(a: string, b: string): boolean {
  const wa = words(a)
  const wb = new Set(words(b))
  if (wa.length === 0 || wb.size === 0) return a.trim().toLowerCase() === b.trim().toLowerCase()
  const shared = wa.filter((w) => wb.has(w)).length
  return shared / Math.min(wa.length, wb.size) >= 0.6
}

/** Run fn over items with at most `limit` running at once */
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    }),
  )
  return out
}

/** Photos in, checklist out: read with the vision model, match to Open Library works. */
export async function recognizeBooks(files: File[]): Promise<RecognizedBook[]> {
  const reads = (await Promise.all(files.map(readImage))).flat()

  // The same book in two photos counts once
  const seen = new Set<string>()
  const unique = reads.filter((r) => {
    const k = `${r.title}|${r.author}`.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })

  const matched = await mapLimit(unique, 8, async (r) => {
    const work = await resolveWork(r.title, r.author || undefined)
    return { r, work }
  })

  const byWork = new Set<string>()
  const books: RecognizedBook[] = []
  matched.forEach(({ r, work }, i) => {
    if (work?.workId) {
      if (byWork.has(work.workId)) return
      byWork.add(work.workId)
    }
    books.push({
      key: work?.workId ?? `read-${i}`,
      workId: work?.workId ?? null,
      // A translation keeps the title as printed on this copy; the work id links them
      title: work && sameTitle(work.title, r.title) ? work.title : r.title,
      author: work?.author || r.author,
      coverUrl: work?.coverUrl ?? null,
      year: work?.year ?? null,
      readTitle: r.title,
      readAuthor: r.author,
      // An unmatched read is less certain
      confidence: work ? r.confidence : Math.min(r.confidence, 0.5),
    })
  })
  return books
}
