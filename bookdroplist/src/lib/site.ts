import 'server-only'
import { headers } from 'next/headers'
import { SITE_URL } from './brand'

/** This site's origin for the current request (for example "https://rangeur.nl") */
export async function siteOrigin(): Promise<string> {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  if (!host) return SITE_URL
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}
