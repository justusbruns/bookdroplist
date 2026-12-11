export const STATUSES = ['have', 'lend', 'sell', 'give', 'want'] as const
export type Status = (typeof STATUSES)[number]

export const STATUS_LABEL: Record<Status, string> = {
  have: 'Heb ik',
  lend: 'Te leen',
  sell: 'Te koop',
  give: 'Weg te geven',
  want: 'Gezocht',
}

/** Short explanation shown when picking a list's default status */
export const STATUS_HINT: Record<Status, string> = {
  have: 'Gewoon in de kast',
  lend: 'Mag geleend worden',
  sell: 'Voor een prijsje',
  give: 'Gratis op te halen',
  want: 'Wil ik graag hebben',
}

/** Tailwind classes per status, from the --status-* tokens */
export const STATUS_CLASS: Record<Status, { badge: string; dot: string; ring: string }> = {
  have: { badge: 'bg-status-have/10 text-status-have', dot: 'bg-status-have', ring: 'ring-status-have' },
  lend: { badge: 'bg-status-lend/10 text-status-lend', dot: 'bg-status-lend', ring: 'ring-status-lend' },
  sell: { badge: 'bg-status-sell/10 text-status-sell', dot: 'bg-status-sell', ring: 'ring-status-sell' },
  give: { badge: 'bg-status-give/10 text-status-give', dot: 'bg-status-give', ring: 'ring-status-give' },
  want: { badge: 'bg-status-want/10 text-status-want', dot: 'bg-status-want', ring: 'ring-status-want' },
}

/** Statuses someone can ask the owner about ("Vraag aan") */
export const REQUESTABLE: Status[] = ['lend', 'sell', 'give']

export function isStatus(value: unknown): value is Status {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value)
}

export function formatPrice(price: number | null | undefined): string | null {
  if (price === null || price === undefined) return null
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(price)
}
