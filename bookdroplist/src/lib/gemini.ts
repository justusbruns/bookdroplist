import 'server-only'
import { GoogleGenAI, MediaResolution, ThinkingLevel, type GenerateContentConfig, type Part } from '@google/genai'

// One way to ask Gemini for a JSON array, streamed: each item is handed over
// as soon as the model has written it, so the first books show while the
// rest of the photo is still being read.
//
// Settings follow Google's guidance for Gemini 3 and later: no temperature
// (deprecated there), a low thinking level for fast extraction, and high
// media resolution, which Google recommends for small and dense text such as
// book spines. A model that refuses some of these gets simpler settings,
// kept for the rest of the process.

// Measured on three test shelves (60 books): gemini-3.8-flash with low
// thinking found 97% at 7 s a photo, the first book after under 2 s;
// gemini-flash-latest 93%, gemini-4-hydrogen 98% but at 10 s and 5 s to the
// first book, gemini-3.5-flash-lite 75-88% at 3 s.
const PREFERRED = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
/** Used when the preferred model is gone or unknown to the key */
const FALLBACK = 'gemini-flash-latest'
let model = PREFERRED

const THINKING: Record<string, ThinkingLevel> = {
  minimal: ThinkingLevel.MINIMAL,
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
}

let client: GoogleGenAI | null = null
function gemini(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured')
  client ??= new GoogleGenAI({
    apiKey,
    // The SDK defaults to v1, which lacks the -latest aliases and the newest models
    apiVersion: 'v1beta',
    // Lets a test point the app at a local stand-in
    ...(process.env.GEMINI_BASE_URL ? { httpOptions: { baseUrl: process.env.GEMINI_BASE_URL } } : {}),
  })
  return client
}

/**
 * How much of the tuned setup the model accepts: 0 everything, 1 only the
 * JSON schema, 2 plain JSON (the prompt names the fields). A refused request
 * steps down, and the process remembers the step.
 */
const LAST = 2
let level = 0

function config(schema: unknown, step: number, { thinking, media }: { thinking: string; media: boolean }): GenerateContentConfig {
  if (step >= 2) return { responseMimeType: 'application/json' }
  const base: GenerateContentConfig = { responseMimeType: 'application/json', responseJsonSchema: schema }
  if (step === 1) return base
  return {
    ...base,
    thinkingConfig: { thinkingLevel: THINKING[process.env.GEMINI_THINKING ?? thinking] ?? ThinkingLevel.LOW },
    ...(media ? { mediaResolution: MediaResolution.MEDIA_RESOLUTION_HIGH } : {}),
  }
}

/** The request itself was refused (a 400), not the key, the quota or the network */
function refused(error: unknown): boolean {
  const text = String((error as { message?: string })?.message ?? error)
  return /\b400\b|INVALID_ARGUMENT/.test(text)
}

/**
 * Pulls complete top-level objects out of a JSON array as it streams in.
 * The text so far is scanned once; an object is parsed when its closing
 * brace arrives.
 */
export class ArrayItems<T> {
  private text = ''
  private pos = 0
  private depth = 0
  private inString = false
  private escaped = false
  private start = -1

  push(chunk: string): T[] {
    this.text += chunk
    const items: T[] = []
    for (; this.pos < this.text.length; this.pos++) {
      const c = this.text[this.pos]
      if (this.inString) {
        if (this.escaped) this.escaped = false
        else if (c === '\\') this.escaped = true
        else if (c === '"') this.inString = false
        continue
      }
      if (c === '"') this.inString = true
      else if (c === '{' || c === '[') {
        this.depth++
        if (c === '{' && this.depth === 2) this.start = this.pos
      } else if (c === '}' || c === ']') {
        if (c === '}' && this.depth === 2 && this.start >= 0) {
          try {
            items.push(JSON.parse(this.text.slice(this.start, this.pos + 1)) as T)
          } catch {
            // A malformed item is skipped; the rest still counts
          }
          this.start = -1
        }
        this.depth--
      }
    }
    return items
  }
}

/**
 * Ask for a JSON array and get its items one by one through onItem.
 * Resolves with all items once the answer is complete.
 */
export async function streamArray<T>({
  parts,
  schema,
  onItem,
  thinking = 'low',
  media = false,
  model: chosen,
}: {
  parts: Part[]
  schema: unknown
  onItem?: (item: T) => void
  thinking?: 'minimal' | 'low' | 'medium' | 'high'
  /** The parts hold images: read them at high resolution */
  media?: boolean
  /** This model and no other (no fallback); default the preferred model */
  model?: string
}): Promise<T[]> {
  const all: T[] = []
  let started = false
  let busyRetried = false
  let only = chosen
  const run = async (step: number) => {
    const stream = await gemini().models.generateContentStream({
      model: only ?? model,
      contents: [{ role: 'user', parts }],
      config: config(schema, step, { thinking, media }),
    })
    const items = new ArrayItems<T>()
    for await (const chunk of stream) {
      const text = chunk.text
      if (!text) continue
      started = true
      for (const item of items.push(text)) {
        all.push(item)
        onItem?.(item)
      }
    }
  }
  for (let step = level; ; step++) {
    try {
      await run(step)
      // Remembered only once simpler settings worked: a bad photo alone changes nothing
      if (step > level) {
        console.warn(`Gemini ${only ?? model}: using settings level ${step} from now on`)
        level = step
      }
      break
    } catch (error) {
      // Nothing handed over yet and the model is unknown: the fallback model
      const text = String((error as Error)?.message ?? error)
      if (!started && !only && model !== FALLBACK && /\b404\b|NOT_FOUND/.test(text)) {
        console.warn(`Gemini ${model} not found, using ${FALLBACK}`)
        model = FALLBACK
        step--
        continue
      }
      // Busy or over quota: this one request goes to the fallback model, so a
      // rate limit on one model does not fail the photo
      if (!started && !only && !busyRetried && /\b(429|500|503)\b|RESOURCE_EXHAUSTED|UNAVAILABLE|overloaded/i.test(text)) {
        console.warn(`Gemini ${model} busy, this request on ${FALLBACK}:`, text.slice(0, 200))
        busyRetried = true
        only = FALLBACK
        step--
        continue
      }
      // Nothing handed over yet and the request was refused: simpler settings
      if (started || step >= LAST || !refused(error)) throw error
      console.warn(`Gemini ${only ?? model} refused settings level ${step}:`, String(error).slice(0, 300))
    }
  }
  return all
}
