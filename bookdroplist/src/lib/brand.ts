/**
 * The site's own domain. Vercel serves it on www.rangeur.com and redirects
 * there, keeping the path; the sign-in settings in Supabase allow rangeur.com
 */
export const PRODUCTION_URL = 'https://rangeur.com'

/** Whether this site's address is fixed, rather than the request's own */
export const PINNED_SITE = process.env.VERCEL_ENV === 'production' || Boolean(process.env.NEXT_PUBLIC_SITE_URL)

/**
 * The site's public address: the domain in production (whatever an older
 * NEXT_PUBLIC_SITE_URL says), else NEXT_PUBLIC_SITE_URL, a preview
 * deployment's own address, or localhost. Links, sign-in mails, the command
 * line tool and the User-Agent of outgoing requests all use it.
 */
export const SITE_URL = (
  process.env.VERCEL_ENV === 'production'
    ? PRODUCTION_URL
    : process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000')
)
  .trim()
  .replace(/\/+$/, '')

/** An honest User-Agent for requests to book sources: who we are and where to find us */
export const USER_AGENT = `Rangeur/1.0 (+${SITE_URL})`
