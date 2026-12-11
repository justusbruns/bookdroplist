/** "vandaag", "gisteren", "3 dagen geleden", ... */
export function timeAgo(iso: string | null | undefined, now = Date.now()): string | null {
  if (!iso) return null
  const days = Math.floor((now - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'vandaag'
  if (days === 1) return 'gisteren'
  if (days < 7) return `${days} dagen geleden`
  if (days < 14) return 'vorige week'
  if (days < 60) return `${Math.floor(days / 7)} weken geleden`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months} maanden geleden`
  return 'meer dan een jaar geleden'
}
