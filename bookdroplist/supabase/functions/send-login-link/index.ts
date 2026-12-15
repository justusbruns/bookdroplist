// Sends a sign-in link from Rangeur (through Resend, from mail.rangeur.com),
// instead of Supabase's own mailer. Anyone can ask: an address without an
// account gets one. The link comes back to /api/auth/verify on the site with
// a token_hash, so it also works when opened on another device.
// Secrets: RESEND_API_KEY (Edge Functions → Secrets). Optional: LOGIN_FROM.
import { createClient } from 'npm:@supabase/supabase-js@2'

const SITES = ['https://rangeur.com', 'https://www.rangeur.com', 'http://localhost:3000', 'http://localhost:3100']
const FROM = Deno.env.get('LOGIN_FROM') ?? 'Rangeur <inloggen@mail.rangeur.com>'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const sha256 = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

const COPY = {
  nl: {
    subject: 'Je inloglink voor Rangeur',
    intro: 'Klik op de knop om in te loggen bij Rangeur. Heb je nog geen account, dan maken we er meteen een voor je.',
    cli: 'Klik op de knop om je terminal (of je agent) in te loggen bij Rangeur.',
    button: 'Inloggen',
    expires: 'De link werkt één keer en verloopt over een uur.',
    ignore: 'Heb je dit niet aangevraagd? Dan kun je deze mail negeren.',
  },
  en: {
    subject: 'Your sign-in link for Rangeur',
    intro: 'Click the button to sign in to Rangeur. If you do not have an account yet, we make one for you right away.',
    cli: 'Click the button to sign your terminal (or your agent) in to Rangeur.',
    button: 'Sign in',
    expires: 'The link works once and expires in an hour.',
    ignore: 'Did you not ask for this? Then you can ignore this email.',
  },
}

function mail(lang: 'nl' | 'en', link: string, forCli: boolean, site: string) {
  const t = COPY[lang]
  const text = `${forCli ? t.cli : t.intro}\n\n${link}\n\n${t.expires}\n${t.ignore}\n\nRangeur`
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1c1c1c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="padding-bottom:20px"><a href="${escape(site)}" style="text-decoration:none;color:#155dfb"><img src="${escape(site)}/email-logo.png" width="35" height="32" alt="" style="vertical-align:middle;border:0"><span style="vertical-align:middle;padding-left:8px;font-size:24px;font-weight:700;letter-spacing:-0.025em;color:#155dfb">Rangeur</span></a></td></tr>
<tr><td style="font-size:16px;line-height:1.5;padding-bottom:24px">${escape(forCli ? t.cli : t.intro)}</td></tr>
<tr><td style="padding-bottom:24px"><a href="${escape(link)}" style="display:inline-block;background:#155dfb;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:12px 24px;border-radius:999px">${escape(t.button)}</a></td></tr>
<tr><td style="font-size:13px;line-height:1.5;color:#6b6b6b">${escape(t.expires)}<br>${escape(t.ignore)}</td></tr>
</table></td></tr></table></body></html>`
  return { subject: t.subject, text, html }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const input = await req.json().catch(() => ({}))
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: 'invalid_email' }, 400)
  const site = SITES.includes(input.site) ? input.site : SITES[0]
  const next = typeof input.next === 'string' && /^\/(?!\/)[^\s\\]{0,300}$/.test(input.next) ? input.next : '/'
  const lang = input.lang === 'en' ? 'en' : 'nl'

  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) return json({ error: 'not_configured' }, 503)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: allowed, error: countError } = await admin.rpc('count_login_link', { p_email_hash: await sha256(email) })
  if (countError) return json({ error: 'failed' }, 500)
  if (!allowed) return json({ error: 'rate_limited' }, 429)

  // A link for an existing account, or a new account for a new address
  let { data: link, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error || !link?.properties?.hashed_token) {
    const created = await admin.auth.admin.createUser({ email, email_confirm: true })
    if (created.error && !/already|registered|exists/i.test(created.error.message)) {
      console.error('createUser failed', created.error.message)
      return json({ error: 'failed' }, 500)
    }
    ;({ data: link, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email }))
  }
  const hash = link?.properties?.hashed_token
  // A new, unconfirmed address gets a sign-up link; anyone else a magic link
  const type = link?.properties?.verification_type === 'signup' ? 'signup' : 'magiclink'
  if (error || !hash) {
    console.error('generateLink failed', error?.message)
    return json({ error: 'failed' }, 500)
  }

  const url = new URL('/api/auth/verify', site)
  url.searchParams.set('token_hash', hash)
  url.searchParams.set('type', type)
  url.searchParams.set('next', next)
  // The logo in the mail comes from the live site, also for links to localhost
  const { subject, text, html } = mail(lang, url.toString(), next.startsWith('/cli/'), site.startsWith('http://') ? SITES[0] : site)

  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [email], subject, text, html }),
  })
  if (!sent.ok) {
    console.error('Resend failed', sent.status, await sent.text().catch(() => ''))
    return json({ error: 'send_failed' }, 502)
  }
  return json({ ok: true })
})
