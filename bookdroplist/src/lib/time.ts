import type { Locale } from './i18n'

/** "vandaag", "gisteren", "3 dagen geleden", ... or "today", "yesterday", "3 days ago", ... */
export function timeAgo(iso: string | null | undefined, locale: Locale = 'nl', now = Date.now()): string | null {
  if (!iso) return null
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000)
  const en = locale === 'en'
  if (days <= 0) return en ? 'today' : 'vandaag'
  if (days === 1) return en ? 'yesterday' : 'gisteren'
  if (days < 7) return en ? `${days} days ago` : `${days} dagen geleden`
  if (days < 14) return en ? 'last week' : 'vorige week'
  if (days < 60) return en ? `${Math.floor(days / 7)} weeks ago` : `${Math.floor(days / 7)} weken geleden`
  const months = Math.floor(days / 30)
  if (months < 12) return en ? `${months} months ago` : `${months} maanden geleden`
  return en ? 'over a year ago' : 'meer dan een jaar geleden'
}
