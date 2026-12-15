/** The site's own domain: rangeur.com and the old address both lead here */
export const PRODUCTION_URL = 'https://www.rangeur.com'

/**
 * The site's public address: NEXT_PUBLIC_SITE_URL if set, the domain in
 * production, a preview deployment's own address, or localhost in
 * development. Links, the command line tool and the User-Agent of outgoing
 * requests all use it.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_ENV === 'production'
    ? PRODUCTION_URL
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'http://localhost:3000')
)
  .trim()
  .replace(/\/+$/, '')

/** An honest User-Agent for requests to book sources: who we are and where to find us */
export const USER_AGENT = `Rangeur/1.0 (+${SITE_URL})`
