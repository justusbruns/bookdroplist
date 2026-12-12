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
