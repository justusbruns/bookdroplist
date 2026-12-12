/**
 * Two languages, Dutch and English. Texts live next to the code that shows
 * them, as one messages(nl, en) pair per file; the English set must have the
 * same keys as the Dutch one. A value is a string or a function that builds
 * one ("3 boeken").
 */
export type Locale = 'nl' | 'en'
export const LOCALES: readonly Locale[] = ['nl', 'en']
export const LOCALE_NAMES: Record<Locale, string> = { nl: 'Nederlands', en: 'English' }
/** The cookie that holds a language chosen in the footer or the profile */
export const LANG_COOKIE = 'lang'
/** For toLocaleDateString and friends */
export const DATE_LOCALE: Record<Locale, string> = { nl: 'nl-NL', en: 'en-GB' }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Value = string | ((...args: any[]) => string)
export type Messages<T> = Record<Locale, T>

export function messages<T extends Record<string, Value>>(nl: T, en: NoInfer<T>): Messages<T> {
  return { nl, en }
}

export function isLocale(v: unknown): v is Locale {
  return v === 'nl' || v === 'en'
}

/**
 * The language for a visitor: a choice they made, else the first language of
 * their browser we have (Dutch for nl, English for anything else), else Dutch.
 */
export function pickLocale(cookie: string | null | undefined, acceptLanguage: string | null | undefined): Locale {
  if (isLocale(cookie)) return cookie
  if (!acceptLanguage) return 'nl'
  const ranked = acceptLanguage
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(';')
      const q = params.find((p) => p.trim().startsWith('q='))
      return { tag: tag.trim(), q: q ? Number(q.trim().slice(2)) || 0 : 1 }
    })
    .filter((x) => x.tag && x.q > 0)
    .sort((a, b) => b.q - a.q)
  for (const { tag } of ranked) {
    if (tag === 'nl' || tag.startsWith('nl-')) return 'nl'
    if (tag === 'en' || tag.startsWith('en-')) return 'en'
  }
  return ranked.length ? 'en' : 'nl'
}

/** A text in both languages, for messages that travel (errors) */
export type Both = { nl: string; en: string }
