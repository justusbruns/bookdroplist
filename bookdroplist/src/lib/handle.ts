import type { Both } from './i18n'

// The handle of a public page, rangeur/<handle>. Kept in step with the
// users_handle_format check in the database.

const RESERVED = new Set([
  'api', 'l', 'u', 'mee', 'ontdek', 'zoek', 'nieuw', 'mijn', 'profiel', 'inloggen', 'dashboard',
  'admin', 'rangeur', 'leesplank', 'over', 'help', 'privacy', 'voorwaarden', 'instellingen',
])

/** Why a handle can't be used, or null when it can */
export function checkHandle(h: string): Both | null {
  if (h.length < 2 || h.length > 30) return { nl: 'Tussen 2 en 30 tekens', en: 'Between 2 and 30 characters' }
  if (!/^[a-z0-9][a-z0-9_-]+$/.test(h)) return { nl: 'Alleen kleine letters, cijfers, - en _', en: 'Only lowercase letters, digits, - and _' }
  if (RESERVED.has(h)) return { nl: 'Dit adres is niet beschikbaar', en: 'This address is not available' }
  return null
}

/** A starting suggestion from a name or email: "Sanne de Vries" → "sanne-de-vries" */
export function suggestHandle(from: string): string {
  return from
    .split('@')[0]
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30)
}
