import type { Locale } from './i18n'

/** Lower case, accents stripped, anything but letters and digits to single spaces */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function words(s: string): string[] {
  return normalize(s).split(' ').filter((w) => w.length > 2)
}

/** Roughly the same title (OCR noise, subtitles), not a translation */
export function sameTitle(a: string, b: string): boolean {
  const wa = words(a)
  const wb = new Set(words(b))
  if (wa.length === 0 || wb.size === 0) return a.trim().toLowerCase() === b.trim().toLowerCase()
  const shared = wa.filter((w) => wb.has(w)).length
  return shared / Math.min(wa.length, wb.size) >= 0.6
}

/** "1 boek", "3 boeken" / "1 book", "3 books" */
export function bookCount(n: number, locale: Locale = 'nl'): string {
  if (locale === 'en') return `${n} ${n === 1 ? 'book' : 'books'}`
  return `${n} ${n === 1 ? 'boek' : 'boeken'}`
}

const LOST_CHAR = /(?<=\p{L})\?(?=\p{L}|\s\p{L})/u

/**
 * Open Library has titles where a character was lost in an import and became
 * "?" ("Gro?mutters"). When a title we read or typed fits the gaps, take the
 * missing letters from it; otherwise the title stays as it is.
 */
export function repairTitle(title: string, ...hints: (string | null | undefined)[]): string {
  if (!LOST_CHAR.test(title)) return title
  const parts = title.split(new RegExp(LOST_CHAR, 'gu'))
  const pattern = new RegExp(
    `^${parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(\\p{L}{1,2})')}$`,
    'iu',
  )
  for (const hint of hints) {
    const m = hint?.trim().match(pattern)
    if (m) return parts.reduce((out, p, i) => out + (i ? m[i] : '') + p, '')
  }
  return title
}

/** "nrc.nl" from "https://www.nrc.nl/…" */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** "Leo Siepe (programmamaker, journalist)" → "Leo Siepe": a name without the note some catalogues add */
export function personName(name: string | null | undefined): string {
  return (name ?? '').replace(/\s*\([^()]*\)\s*$/, '').trim()
}

/**
 * The same word, allowing one misread letter in words of five letters or more
 * ("Kahnemann", "Vreemdelinq"): a letter wrong, missing or extra.
 */
export function nearWord(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
      continue
    }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else {
      i++
      j++
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1
}
