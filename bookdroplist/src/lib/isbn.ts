// ISBN helpers, shared by the scanner (browser) and the lookup (server).

/** True for a 13-digit ISBN (EAN-13 starting 978/979) with a valid check digit */
export function isIsbn13(code: string): boolean {
  if (!/^97[89]\d{10}$/.test(code)) return false
  const sum = code
    .slice(0, 12)
    .split('')
    .reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === Number(code[12])
}

/** ISBN-10 to ISBN-13 (978 prefix); null when not a valid ISBN-10 */
export function isbn10to13(code: string): string | null {
  const c = code.toUpperCase()
  if (!/^\d{9}[\dX]$/.test(c)) return null
  const sum = c.split('').reduce((acc, d, i) => acc + (d === 'X' ? 10 : Number(d)) * (10 - i), 0)
  if (sum % 11 !== 0) return null
  const base = '978' + c.slice(0, 9)
  const s = base.split('').reduce((acc, d, i) => acc + Number(d) * (i % 2 ? 3 : 1), 0)
  return base + ((10 - (s % 10)) % 10)
}

/** Any typed or scanned ISBN form to a valid ISBN-13, or null */
export function normalizeIsbn(input: string): string | null {
  const c = input.replace(/[\s-]/g, '')
  if (isIsbn13(c)) return c
  return isbn10to13(c)
}
