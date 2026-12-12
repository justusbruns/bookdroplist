import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { LANG_COOKIE, pickLocale, type Locale, type Messages } from './i18n'

/** The visitor's language on the server: their choice, else their browser's */
export const getLocale = cache(async function getLocale(): Promise<Locale> {
  const [jar, h] = await Promise.all([cookies(), headers()])
  return pickLocale(jar.get(LANG_COOKIE)?.value, h.get('accept-language'))
})

/** The texts of one messages() pair in the visitor's language */
export async function getT<T>(m: Messages<T>): Promise<T> {
  return m[await getLocale()]
}
