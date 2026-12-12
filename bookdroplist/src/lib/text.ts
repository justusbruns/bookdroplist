/** Lower case, accents stripped, anything but letters and digits to single spaces */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** "1 boek", "3 boeken" */
export function bookCount(n: number): string {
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
