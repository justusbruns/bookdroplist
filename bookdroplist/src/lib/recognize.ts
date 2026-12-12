import 'server-only'
import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from '@google/generative-ai'
import { resolveWork } from './works'
import { repairTitle, sameTitle } from './text'
import type { RecognizedBook } from './types'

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

export interface Read {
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
  return (JSON.parse(result.response.text()) as Read[])
    .filter((b) => b && typeof b.title === 'string' && b.title.trim().length > 1)
    .map((b) => ({
      title: b.title.trim(),
      author: (b.author || '').trim(),
      confidence: Math.max(0, Math.min(1, Number(b.confidence) || 0)),
    }))
}

/** Photos in, what they say out: every readable spine once */
export async function readPhotos(files: File[]): Promise<Read[]> {
  const reads = (await Promise.all(files.map(readImage))).flat()
  // The same book in two photos counts once
  const seen = new Set<string>()
  return reads.filter((r) => {
    const k = `${r.title}|${r.author}`.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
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

/** A read matched to a book in Open Library, Google Books or Inventaire */
export async function matchRead(r: Read, key: string): Promise<RecognizedBook> {
  const work = await resolveWork(r.title, r.author || undefined)
  if (!work) return { ...unmatched(r, key), confidence: Math.min(r.confidence, 0.5) }
  return {
    key,
    workId: work.workId,
    // A translation keeps the title as printed on this copy; the work id links them
    title: sameTitle(work.title, r.title) ? repairTitle(work.title, r.title) : r.title,
    author: work.author || r.author,
    coverUrl: work.coverUrl,
    year: work.year,
    isbn: work.isbn ?? null,
    readTitle: r.title,
    readAuthor: r.author,
    confidence: r.confidence,
  }
}
