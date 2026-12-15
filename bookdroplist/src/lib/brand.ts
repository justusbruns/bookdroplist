/**
 * The site's public address. Set NEXT_PUBLIC_SITE_URL for its own domain;
 * otherwise Vercel's production domain, or localhost in development. Links,
 * the command line tool and the User-Agent of outgoing requests all use it.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
)
  .trim()
  .replace(/\/+$/, '')

/** An honest User-Agent for requests to book sources: who we are and where to find us */
export const USER_AGENT = `Rangeur/1.0 (+${SITE_URL})`
