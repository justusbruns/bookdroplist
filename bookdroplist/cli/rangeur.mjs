#!/usr/bin/env node
// Rangeur on the command line: everything the site can do, for people and
// for AI agents. One file, no dependencies, Node 18 or newer.
//
//   rangeur help            all commands
//   rangeur login --token   log in with an API token (or set RANGEUR_TOKEN)
//
// Output is JSON when --json is given or when stdout is not a terminal (an
// agent, a pipe), and readable text otherwise.

import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, extname, join } from 'node:path'

const VERSION = '1.3.0'
// The site this copy was downloaded from: filled in when /rangeur.mjs is served
const SERVED_FROM = '__RANGEUR_SITE__'
const DEFAULT_SITE = SERVED_FROM.startsWith('http') ? SERVED_FROM : 'http://localhost:3000'
const UA = `rangeur-cli/${VERSION} (+${DEFAULT_SITE})`

// ---------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------

/** Positional arguments and --flags (--flag, --flag value, --flag=value, repeated flags collect) */
function parseArgs(argv) {
  const pos = []
  const flags = {}
  const BOOL = new Set(['json', 'pretty', 'yes', 'public', 'private', 'tips', 'no-tips', 'clear', 'new', 'off', 'titles', 'no-wait', 'wait', 'all', 'help', 'version', 'unmatched'])
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--') {
      pos.push(...argv.slice(i + 1))
      break
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=')
      const key = eq > 0 ? a.slice(2, eq) : a.slice(2)
      let value
      if (eq > 0) value = a.slice(eq + 1)
      else if (BOOL.has(key)) value = true
      else if (i + 1 < argv.length) value = argv[++i]
      else value = true
      if (key in flags) flags[key] = [].concat(flags[key], value)
      else flags[key] = value
    } else if (a === '-h') flags.help = true
    else if (a === '-y') flags.yes = true
    else pos.push(a)
  }
  return { pos, flags }
}

const list = (v) => (v === undefined ? [] : [].concat(v))
const str = (v) => (Array.isArray(v) ? v[v.length - 1] : v)
/** The name for a new list: --name <name> or --new=<name> */
const newName = (flags) => {
  const v = typeof flags.name === 'string' || Array.isArray(flags.name) ? str(flags.name) : str(flags.new)
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

let JSON_OUT = false

class CliError extends Error {
  constructor(message, code = 1, extra) {
    super(message)
    this.code = code
    this.extra = extra
  }
}

function out(data, text) {
  if (JSON_OUT) process.stdout.write(JSON.stringify(data, null, 2) + '\n')
  else process.stdout.write((typeof text === 'function' ? text(data) : text ?? JSON.stringify(data, null, 2)) + '\n')
}

/** Progress and hints: on stderr, so JSON on stdout stays clean */
const note = (msg) => process.stderr.write(msg + '\n')

// ---------------------------------------------------------------------------
// Config and session
// ---------------------------------------------------------------------------

/** A setting from the environment: RANGEUR_<name> */
const env = (name) => process.env[`RANGEUR_${name}`]
const CONFIG = process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
const HOME = env('HOME') || join(CONFIG, 'rangeur')
const SESSION_FILE = join(HOME, 'session.json')
const PENDING_FILE = join(HOME, 'pending-login.json')

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}
function writeJson(file, data) {
  mkdirSync(HOME, { recursive: true, mode: 0o700 })
  writeFileSync(file, JSON.stringify(data, null, 2), { mode: 0o600 })
}

/** Rangeur's own address for any of its names: www and the old address are rangeur.com */
function sameSite(url) {
  const u = String(url ?? '').replace(/\/+$/, '')
  return /^https:\/\/(www\.rangeur\.com|bookdroplist\.vercel\.app)$/.test(u) ? 'https://rangeur.com' : u
}
let SITE = sameSite(env('SITE') || DEFAULT_SITE)
// Where requests go: the site's main address, once siteConfig() has followed
// its redirect. SITE stays as given, to know which site a saved login is for
let BASE = null
let LANG = env('LANG') === 'en' ? 'en' : 'nl'

let configCache = null
async function siteConfig() {
  if (configCache) return configCache
  const r = await fetch(`${SITE}/api/cli/config`, { headers: { 'User-Agent': UA } }).catch((e) => {
    throw new CliError(`Cannot reach ${SITE}: ${e.message}`)
  })
  if (!r.ok) throw new CliError(`${SITE} has no command line support (HTTP ${r.status})`)
  // Follow the site to its main address (www.rangeur.com → rangeur.com), so
  // later requests need no redirect: fetch drops the Authorization header on one
  BASE = new URL(r.url).origin
  const c = await r.json()
  configCache = { ...c, supabaseUrl: String(c.supabaseUrl ?? '').trim().replace(/\/+$/, ''), anonKey: String(c.anonKey ?? '').trim() }
  return configCache
}

async function auth(path, body, extraHeaders = {}) {
  const { supabaseUrl, anonKey } = await siteConfig()
  const r = await fetch(`${supabaseUrl}/auth/v1${path}`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json', 'User-Agent': UA, ...extraHeaders },
    body: JSON.stringify(body ?? {}),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new CliError(data.msg || data.error_description || data.message || `Login failed (HTTP ${r.status})`)
  return data
}

async function rpc(fn, args) {
  const { supabaseUrl, anonKey } = await siteConfig()
  const r = await fetch(`${supabaseUrl}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify(args),
  })
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new CliError(data?.message || `Login step ${fn} failed (HTTP ${r.status})`)
  return data
}

function saveSession(s) {
  const session = {
    site: SITE,
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_at: s.expires_at ?? Math.floor(Date.now() / 1000) + (s.expires_in ?? 3600),
    email: s.user?.email ?? null,
    user_id: s.user?.id ?? null,
  }
  writeJson(SESSION_FILE, session)
  return session
}

/** A fresh access token, refreshed when it is about to expire; null when logged out */
const API_TOKEN = /^rg_[0-9a-f]{48}$/
/** An API token in use: RANGEUR_TOKEN, or one saved by `login --token` */
function apiToken() {
  const fromEnv = env('TOKEN')?.trim()
  if (fromEnv) return fromEnv
  const s = readJson(SESSION_FILE)
  return s?.api_token && (!s.site || sameSite(s.site) === SITE) ? s.api_token : null
}

async function accessToken() {
  const token = apiToken()
  if (token) return token
  if (env('ACCESS_TOKEN')) return env('ACCESS_TOKEN')
  const s = readJson(SESSION_FILE)
  if (!s?.refresh_token) return null
  if (s.site && sameSite(s.site) !== SITE) return null
  if (s.expires_at && s.expires_at - 60 > Date.now() / 1000) return s.access_token
  try {
    const fresh = await auth('/token?grant_type=refresh_token', { refresh_token: s.refresh_token })
    return saveSession(fresh).access_token
  } catch (e) {
    throw new CliError(`Your session has ended (${e.message}). Log in again: rangeur login <email>`, 2)
  }
}

// ---------------------------------------------------------------------------
// The site's API
// ---------------------------------------------------------------------------

async function api(method, path, { body, form, auth: needAuth = false, stream = false, query } = {}) {
  await siteConfig()
  const token = await accessToken()
  if (needAuth && !token) throw new CliError('Not logged in. Run: rangeur login <email>', 2)
  const url = new URL(path, BASE || SITE)
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  const headers = { 'User-Agent': UA, Cookie: `lang=${LANG}`, Accept: 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  let payload
  if (form) payload = form
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const r = await fetch(url, { method, headers, body: payload, redirect: 'follow' }).catch((e) => {
    throw new CliError(`Cannot reach ${SITE}: ${e.message}`)
  })
  if (!r.ok) {
    const data = await r.json().catch(() => ({}))
    if (r.status === 401 && apiToken()) throw new CliError(`This API token does not work (anymore). Make a new one on ${SITE}/profiel under "API & CLI".`, 2, { status: 401 })
    throw new CliError(data.error || `HTTP ${r.status} for ${method} ${url.pathname}`, r.status === 401 ? 2 : 1, { status: r.status })
  }
  if (stream) return r
  return r.json()
}

// ---------------------------------------------------------------------------
// Finding lists, books and entries
// ---------------------------------------------------------------------------

let meCache = null
async function me() {
  if (!meCache) meCache = await api('GET', '/api/me', { auth: true })
  return meCache
}

/**
 * A list by its code (xje8w98wn2), its link (/l/<code>, /<handle>/<name>, a
 * full URL) or, among my own lists, its name.
 */
async function resolveList(ref) {
  if (!ref) throw new CliError('Which list? Give its code, link or name (see: rangeur lists)')
  const raw = String(ref).trim()
  let path = raw
  try {
    if (/^https?:\/\//.test(raw)) path = new URL(raw).pathname
  } catch {}
  const l = /^\/?l\/([^/?#]+)/.exec(path)
  if (l) return decodeURIComponent(l[1])
  if (/^[a-z0-9]{10}$/.test(raw) || /^[0-9a-f-]{36}$/i.test(raw)) return raw
  const readable = /^\/?([a-z0-9_-]+)\/([^/?#]+)\/?$/i.exec(path)
  if (readable && (raw.startsWith('/') || raw.startsWith('http'))) {
    const user = await api('GET', `/api/users/${encodeURIComponent(readable[1])}`)
    const want = `/${readable[1].toLowerCase()}/${decodeURIComponent(readable[2]).toLowerCase()}`
    const hit = user.lists.find((x) => new URL(x.url).pathname.toLowerCase() === want)
    if (hit) return hit.slug
    throw new CliError(`No public list at ${want}`)
  }
  // A name among my lists
  const mine = (await me()).lists
  const name = raw.toLowerCase()
  const exact = mine.filter((x) => x.title.toLowerCase() === name)
  if (exact.length === 1) return exact[0].slug
  const partial = mine.filter((x) => x.title.toLowerCase().includes(name))
  if (partial.length === 1) return partial[0].slug
  if (exact.length + partial.length > 1) {
    throw new CliError(`More than one list matches "${raw}": ${partial.map((x) => `${x.title} (${x.slug})`).join(', ')}`)
  }
  throw new CliError(`No list found for "${raw}" (see: rangeur lists)`)
}

async function getList(slug) {
  return api('GET', `/api/lists/${encodeURIComponent(slug)}`)
}

/** A book on a list by its entry id, its place (1, 2, …) or a piece of its title */
function resolveEntry(listData, ref) {
  if (ref === undefined || ref === true) throw new CliError('Which book? Give its number on the list, entry id or a piece of its title')
  const books = listData.books
  const r = String(ref).trim()
  const byId = books.find((b) => b.entryId === r || b.bookId === r)
  if (byId) return byId
  if (/^\d+$/.test(r)) {
    const b = books[Number(r) - 1]
    if (b) return b
    throw new CliError(`The list has ${books.length} books; there is no number ${r}`)
  }
  const q = r.toLowerCase()
  const hits = books.filter((b) => b.title.toLowerCase().includes(q) || `${b.title} ${b.author ?? ''}`.toLowerCase().includes(q))
  if (hits.length === 1) return hits[0]
  if (hits.length > 1) throw new CliError(`More than one book matches "${r}": ${hits.map((b, i) => `${b.title}`).join('; ')}. Use its number or entry id.`)
  throw new CliError(`No book matching "${r}" on "${listData.title}"`)
}

const ISBN = /^(97[89])?\d{9}[\dXx]$/

/** "9789023417378", "Title", "Title by Author" or "Title - Author" to a book to save */
async function findBook(query, { author } = {}) {
  const q = String(query).trim()
  const digits = q.replace(/[-\s]/g, '')
  if (ISBN.test(digits)) {
    const hit = await api('GET', `/api/isbn/${digits}`).catch(() => null)
    if (hit?.work) return { ...hit.work, isbn: hit.isbn }
    throw new CliError(`No book found for ISBN ${digits}`)
  }
  const m = /^(.*?)\s+(?:by|door|-|—|–)\s+(.+)$/i.exec(q)
  const title = m ? m[1] : q
  const by = author ?? (m ? m[2] : null)
  const { works } = await api('GET', '/api/works/search', { query: { q: by ? `${title} ${by}` : title } })
  if (works?.length) return works[0]
  if (by) {
    const again = await api('GET', '/api/works/search', { query: { q: title } })
    if (again.works?.length) return again.works[0]
  }
  // Not found anywhere: saved as typed
  return { workId: null, title, author: by ?? null, coverUrl: null, year: null }
}

const toBook = (w) => ({
  workId: w.workId ?? null,
  title: w.title,
  author: w.author || null,
  coverUrl: w.coverUrl ?? null,
  year: w.year ?? null,
  isbn: w.isbn ?? null,
})

// ---------------------------------------------------------------------------
// Text output helpers
// ---------------------------------------------------------------------------

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`
const listLine = (l) =>
  `${l.slug}  ${l.title}  (${plural(l.bookCount, 'book', 'books')}${l.isPublic ? ', public' : ''}${l.tipsWelcome ? ', tips welcome' : ''}${l.shared ? ', shared with you' : ''}${l.owner ? `, by ${l.owner.name}` : ''})`
const bookLine = (b, i) => `${String(i + 1).padStart(3)}. ${b.title}${b.author ? ` — ${b.author}` : ''}${b.year ? ` (${b.year})` : ''}${b.note ? `  [${b.note}]` : ''}${b.link ? `  <${b.link.url}>` : ''}`

function showList(l) {
  const lines = [
    `${l.title}`,
    l.description ? l.description : null,
    `${l.url}`,
    `${plural(l.books.length, 'book', 'books')} · ${l.isPublic ? 'on profile page' : 'link only'}${l.tipsWelcome ? ' · tips welcome' : ''}${l.location ? ` · ${l.location.name ?? 'location set'}` : ''}`,
    l.team.length ? `Kept by: ${l.team.map((m) => m.name + (m.isOwner ? ' (owner)' : '')).join(', ')}` : null,
    l.inviteUrl ? `Invite link: ${l.inviteUrl}` : null,
    '',
    ...l.books.map(bookLine),
  ]
  return lines.filter((x) => x !== null).join('\n')
}

// ---------------------------------------------------------------------------
// Reading a stream of books (import, scan)
// ---------------------------------------------------------------------------

/** The site's recognize/import stream: JSON lines with read books, then their matches */
async function collectStream(response) {
  const rows = new Map()
  let source = null
  let error = null
  const decoder = new TextDecoder()
  let buffer = ''
  const handle = (line) => {
    if (!line.trim()) return
    const e = JSON.parse(line)
    if (e.type === 'source') source = { title: e.title, url: e.url }
    else if (e.type === 'read') for (const b of e.books) rows.set(b.key, { ...b, matched: false })
    else if (e.type === 'reread') rows.set(e.book.key, { ...e.book, matched: false })
    else if (e.type === 'match') {
      rows.set(e.book.key, { ...e.book, matched: true })
      if (!JSON_OUT) process.stderr.write('.')
    } else if (e.type === 'error') error = e.message
  }
  for await (const chunk of response.body) {
    buffer += decoder.decode(chunk, { stream: true })
    let nl
    while ((nl = buffer.indexOf('\n')) >= 0) {
      handle(buffer.slice(0, nl))
      buffer = buffer.slice(nl + 1)
    }
  }
  handle(buffer)
  if (!JSON_OUT && rows.size) process.stderr.write('\n')
  if (error && !rows.size) throw new CliError(error)
  const books = [...rows.values()].map((b) => ({
    title: b.title,
    author: b.author || null,
    year: b.year ?? null,
    isbn: b.isbn ?? null,
    workId: b.workId ?? null,
    coverUrl: b.coverUrl ?? null,
    confidence: b.confidence,
    found: !!b.workId || b.confidence >= 1,
    readAs: b.readTitle ? { title: b.readTitle, author: b.readAuthor ?? null } : null,
  }))
  return { source, books }
}

/** Save what was read to a list (--to) or a new one (--new), as on the site's checklist */
async function saveFound(result, flags, defaultName) {
  const min = flags['min-confidence'] !== undefined ? Number(str(flags['min-confidence'])) : 0.6
  // As the site's checklist: ticked when read with enough certainty; --unmatched takes everything
  const keep = result.books.filter((b) => flags.unmatched || (b.confidence ?? 1) >= min)
  const books = keep.map(toBook)
  if (!flags.to && !flags.new && flags.name === undefined) return { ...result, saved: null }
  if (!books.length) throw new CliError(`Nothing to save: none of the ${result.books.length} books read was certain enough (see --min-confidence, --unmatched)`)
  if (flags.to) {
    const slug = await resolveList(str(flags.to))
    const r = await api('POST', `/api/lists/${slug}/entries`, { auth: true, body: { books } })
    return { ...result, saved: { slug, ...r } }
  }
  const title = newName(flags) || result.source?.title || defaultName
  const r = await api('POST', '/api/lists', { auth: true, body: { title, books } })
  return { ...result, saved: { slug: r.slug, added: r.count, already: 0, url: `${SITE}/l/${r.slug}` } }
}

const foundText = (r) =>
  [
    r.source?.title ? `From: ${r.source.title}${r.source.url ? ` (${r.source.url})` : ''}` : null,
    ...r.books.map((b, i) => `${b.found ? '✓' : '?'} ${bookLine(b, i).trimStart()}${b.found ? '' : '  (not found, saved only with --unmatched)'}`),
    r.saved ? `\nSaved ${plural(r.saved.added, 'book', 'books')}${r.saved.already ? `, ${r.saved.already} already there` : ''} to ${r.saved.url ?? r.saved.slug}` : '\nNot saved. Add --to <list> or --new [--name <name>] to save these books.',
  ]
    .filter((x) => x !== null)
    .join('\n')

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

const commands = {}
const help = {}
function command(name, usage, description, fn) {
  commands[name] = fn
  help[name] = { usage, description }
}

// --- Account ---------------------------------------------------------------

command('login', 'login --token <rg_…|-> | login <email> [--no-wait] | login --wait | login --link <link from the email>', 'Log in with an API token from your profile ("API & CLI"; - reads it from stdin), or with a magic link: open the link from the email on any device; this command waits until you do (up to 15 minutes). Instead of logging in you can also set RANGEUR_TOKEN.', async ({ pos, flags }) => {
  if (flags.token) return loginWithToken(flags.token === true || str(flags.token) === '-' ? readFileSync(0, 'utf8') : str(flags.token))
  if (flags.link) return loginWithLink(str(flags.link))
  if (flags.wait) return waitForLogin()
  const email = pos[0]
  if (!email || !email.includes('@')) throw new CliError('Usage: rangeur login <email>')
  const code = randomBytes(16).toString('hex')
  const secret = randomBytes(32).toString('hex')
  const verifier = randomBytes(32).toString('base64url')
  await rpc('start_cli_login', { p_code: code, p_secret_hash: createHash('sha256').update(secret).digest('hex') })
  writeJson(PENDING_FILE, { site: SITE, code, secret, verifier, email, started: Date.now() })
  // Rangeur sends the link (an address without an account gets one); it comes
  // back to the site, which hands it to this waiting command
  await api('POST', '/api/auth/request', { body: { email: email.trim().toLowerCase(), redirect: `/cli/${code}`, lang: LANG } })
  note(`A login link was sent to ${email}. Open it (on any device) to log in here.`)
  note('If opening it logs in your browser instead, copy the link from the email and run: rangeur login --link "<link>"')
  if (flags['no-wait']) return out({ ok: true, waiting: true, email, next: 'rangeur login --wait' }, 'Run `rangeur login --wait` after opening the link.')
  return waitForLogin()
})

/** Save an API token after checking it works; the token itself is never printed */
async function loginWithToken(raw) {
  const token = String(raw ?? '').trim()
  if (!API_TOKEN.test(token)) throw new CliError(`That is not a Rangeur API token (rg_…). Make one on ${SITE}/profiel under "API & CLI".`)
  process.env.RANGEUR_TOKEN = token
  const who = await me()
  writeJson(SESSION_FILE, { site: SITE, api_token: token, email: who.email, user_id: who.userId })
  return out({ ok: true, email: who.email, userId: who.userId, site: SITE, via: 'api token' }, `Logged in as ${who.email} (API token)`)
}

async function waitForLogin() {
  const p = readJson(PENDING_FILE)
  if (!p || sameSite(p.site) !== SITE) throw new CliError('No login waiting. Start one: rangeur login <email>')
  note('Waiting for you to open the link…')
  const until = p.started + 15 * 60 * 1000
  while (Date.now() < until) {
    const rows = await rpc('claim_cli_login', { p_code: p.code, p_secret: p.secret })
    const hit = Array.isArray(rows) ? rows[0] : null
    if (hit) return finishLogin(hit.kind, hit.credential, p.verifier)
    await new Promise((r) => setTimeout(r, 2500))
  }
  throw new CliError('The link was not opened within 15 minutes. Start again: rangeur login <email>')
}

async function finishLogin(kind, credential, verifier) {
  let session
  if (kind === 'code') {
    if (!verifier) throw new CliError('This link belongs to another login attempt. Start again: rangeur login <email>')
    session = await auth('/token?grant_type=pkce', { auth_code: credential, code_verifier: verifier })
  } else if (kind?.startsWith('token_hash:')) {
    session = await auth('/verify', { type: kind.slice('token_hash:'.length), token_hash: credential })
  } else throw new CliError('Unknown login link')
  if (!session.access_token) throw new CliError('Logging in failed')
  const s = saveSession(session)
  rmSync(PENDING_FILE, { force: true })
  return out({ ok: true, email: s.email, userId: s.user_id, site: SITE }, `Logged in as ${s.email}`)
}

/** The link from the email, pasted instead of opened */
async function loginWithLink(link) {
  const p = readJson(PENDING_FILE)
  let url
  try {
    url = new URL(link)
  } catch {
    throw new CliError('That is not a link')
  }
  const sp = url.searchParams
  if (sp.get('token_hash')) return finishLogin(`token_hash:${sp.get('type') || 'email'}`, sp.get('token_hash'), p?.verifier)
  if (sp.get('code')) return finishLogin('code', sp.get('code'), p?.verifier)
  // Supabase's own link (…/auth/v1/verify?token=…): follow it once and read where it sends us
  if (url.pathname.endsWith('/auth/v1/verify') && sp.get('token')) {
    const r = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': UA } })
    const to = r.headers.get('location')
    if (!to) throw new CliError('The link did not work (expired or used already?)')
    const next = new URL(to)
    const hash = new URLSearchParams(next.hash.slice(1))
    if (hash.get('access_token')) {
      const s = saveSession({ access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token'), expires_in: Number(hash.get('expires_in') || 3600) })
      rmSync(PENDING_FILE, { force: true })
      meCache = null
      const who = await me()
      writeJson(SESSION_FILE, { ...s, email: who.email, user_id: who.userId })
      return out({ ok: true, email: who.email, userId: who.userId, site: SITE }, `Logged in as ${who.email}`)
    }
    if (next.searchParams.get('code')) return finishLogin('code', next.searchParams.get('code'), p?.verifier)
    throw new CliError(hash.get('error_description') || next.searchParams.get('error_description') || 'The link did not work (expired or used already?)')
  }
  throw new CliError('This does not look like a Rangeur login link')
}

command('logout', 'logout', 'Log out on this computer.', async () => {
  const s = readJson(SESSION_FILE)
  if (s?.access_token && !s.api_token) await auth('/logout?scope=local', {}, { Authorization: `Bearer ${s.access_token}` }).catch(() => null)
  rmSync(SESSION_FILE, { force: true })
  return out({ ok: true }, 'Logged out')
})

command('whoami', 'whoami', 'Who is logged in, with your public page and lists.', async () => {
  const who = await me()
  return out(who, (w) => [`${w.displayName ?? w.email} <${w.email}>`, w.profileUrl ? `Public page: ${w.profileUrl}` : null, plural(w.lists.length, 'list', 'lists')].filter(Boolean).join('\n'))
})

command('profile', 'profile [--name <display name>] [--handle <address>]', 'Show or change your display name and the address of your public page (empty string clears).', async ({ flags }) => {
  const body = {}
  if (flags.name !== undefined) body.displayName = flags.name === true ? '' : str(flags.name)
  if (flags.handle !== undefined) body.handle = flags.handle === true ? '' : str(flags.handle)
  if (Object.keys(body).length) {
    await api('PATCH', '/api/me/profile', { auth: true, body })
    meCache = null
  }
  const who = await me()
  const data = { displayName: who.displayName, handle: who.handle, profileUrl: who.profileUrl }
  return out(data, `Name: ${data.displayName ?? '(none)'}\nPublic page: ${data.profileUrl ?? '(none)'}`)
})

// --- Lists -----------------------------------------------------------------

command('lists', 'lists', 'Your lists: your own and those you keep with others.', async () => {
  const { lists } = await me()
  return out({ lists }, () => (lists.length ? lists.map(listLine).join('\n') : 'No lists yet. Make one: rangeur create "<name>"'))
})

command('show', 'show <list>', 'One list with its books (numbered: use these numbers in other commands). Works for any list you have the link of.', async ({ pos }) => {
  const l = await getList(await resolveList(pos[0]))
  return out(l, showList)
})

command('discover', 'discover [search words]', 'Public lists of everyone, most recently changed first.', async ({ pos }) => {
  const { lists } = await api('GET', '/api/lists', { query: { q: pos.join(' ') } })
  return out({ lists }, () => lists.map(listLine).join('\n') || 'Nothing found')
})

command('user', 'user <handle>', "Someone's public page and their public lists.", async ({ pos }) => {
  if (!pos[0]) throw new CliError('Usage: rangeur user <handle>')
  const u = await api('GET', `/api/users/${encodeURIComponent(pos[0].replace(/^@/, ''))}`)
  return out(u, () => [`${u.displayName ?? u.handle}  ${u.url}`, ...u.lists.map(listLine)].join('\n'))
})

command(
  'create',
  'create <name> [--description <text>] [--book <title|"title by author"|isbn>]… [--public] [--tips]',
  'Make a new list, empty or with books.',
  async ({ pos, flags }) => {
    const title = pos.join(' ').trim()
    if (!title) throw new CliError('Usage: rangeur create <name>')
    const books = []
    for (const q of list(flags.book).concat(list(flags.isbn))) books.push(toBook(await findBook(q)))
    const r = await api('POST', '/api/lists', {
      auth: true,
      body: books.length ? { title, books, description: str(flags.description) ?? null } : { title, empty: true, description: str(flags.description) ?? null },
    })
    const patch = {}
    if (flags.public) patch.isPublic = true
    if (flags.tips) patch.openToAll = true
    if (Object.keys(patch).length) await api('PATCH', `/api/lists/${r.slug}`, { auth: true, body: patch })
    const l = await getList(r.slug)
    return out(l, (x) => `Made "${x.title}": ${x.url}\n${x.books.map(bookLine).join('\n')}`)
  },
)

command(
  'update',
  'update <list> [--title <name>] [--description <text>] [--public|--private] [--tips|--no-tips]',
  'Change a list: its name, description, whether it shows on your profile page, and whether everyone may add books ("tips welcome").',
  async ({ pos, flags }) => {
    const slug = await resolveList(pos[0])
    const body = {}
    if (flags.title !== undefined) body.title = str(flags.title)
    if (flags.description !== undefined) body.description = flags.description === true ? null : str(flags.description) || null
    if (flags.public) body.isPublic = true
    if (flags.private) body.isPublic = false
    if (flags.tips) body.openToAll = true
    if (flags['no-tips']) body.openToAll = false
    if (!Object.keys(body).length) throw new CliError('Nothing to change. See: rangeur help update')
    await api('PATCH', `/api/lists/${slug}`, { auth: true, body })
    const l = await getList(slug)
    return out(l, (x) => `Saved. ${x.title}: ${x.url}`)
  },
)

command('delete', 'delete <list> --yes', 'Delete a list for good (only its owner). Asks for --yes.', async ({ pos, flags }) => {
  const slug = await resolveList(pos[0])
  const l = await getList(slug)
  if (!flags.yes) throw new CliError(`This deletes "${l.title}" with ${plural(l.books.length, 'book', 'books')} for good. Add --yes to go ahead.`)
  await api('DELETE', `/api/lists/${slug}`, { auth: true })
  return out({ ok: true, deleted: { slug, title: l.title, books: l.books.length } }, `Deleted "${l.title}"`)
})

command(
  'location',
  'location <list> (--postcode <postcode or place> | --lat <n> --lng <n> | --clear) [--kind home|public]',
  'Where the books are. At home only the neighbourhood is shown (about 500 m); a public spot (little free library, bookcase) exactly.',
  async ({ pos, flags }) => {
    const slug = await resolveList(pos[0])
    let location
    if (flags.clear) location = null
    else {
      let point
      if (flags.postcode || flags.place) point = await api('GET', '/api/geocode', { query: { q: str(flags.postcode ?? flags.place) } })
      else if (flags.lat !== undefined && flags.lng !== undefined) point = { lat: Number(str(flags.lat)), lng: Number(str(flags.lng)) }
      else throw new CliError('Give --postcode, --lat and --lng, or --clear')
      const kind = str(flags.kind) === 'public' ? 'public' : 'private'
      location = { lat: point.lat, lng: point.lng, kind }
    }
    const r = await api('PATCH', `/api/lists/${slug}`, { auth: true, body: { location } })
    return out({ ok: true, slug, location: location && { ...location, name: r.locationName } }, location ? `Location set: ${r.locationName ?? `${location.lat}, ${location.lng}`}` : 'Location removed')
  },
)

// --- Books on lists ----------------------------------------------------------

command(
  'add',
  'add <list> <book>… [--author <name>]   (book: "title", "title by author" or an ISBN)',
  'Put books on a list. Each book is looked up (Open Library, Google Books); one that is not found is saved as typed.',
  async ({ pos, flags }) => {
    const slug = await resolveList(pos[0])
    const queries = pos.slice(1).concat(list(flags.book), list(flags.isbn))
    if (!queries.length) throw new CliError('Usage: rangeur add <list> "<title>" ["<title by author>" | <isbn>]…')
    const books = []
    for (const q of queries) books.push(toBook(await findBook(q, { author: queries.length === 1 ? str(flags.author) : undefined })))
    const r = await api('POST', `/api/lists/${slug}/entries`, { auth: true, body: { books } })
    return out({ slug, ...r, books }, () => `Added ${plural(r.added, 'book', 'books')}${r.already ? ` (${r.already} already on the list)` : ''}:\n${books.map(bookLine).join('\n')}`)
  },
)

command('remove', 'remove <list> <book>', 'Take a book off a list. <book> is its number on the list (see show), its entry id or a piece of its title.', async ({ pos }) => {
  const slug = await resolveList(pos[0])
  const entry = resolveEntry(await getList(slug), pos.slice(1).join(' ') || undefined)
  await api('DELETE', `/api/entries/${entry.entryId}`, { auth: true })
  return out({ ok: true, removed: entry }, `Took "${entry.title}" off the list`)
})

command('note', 'note <list> <book> [text]', 'Set the note on a book on a list (at most 280 characters); without text it is cleared.', async ({ pos, flags }) => {
  const slug = await resolveList(pos[0])
  const entry = resolveEntry(await getList(slug), pos[1])
  const text = flags.text !== undefined ? str(flags.text) : pos.slice(2).join(' ')
  const r = await api('PATCH', `/api/entries/${entry.entryId}`, { auth: true, body: { note: text } })
  return out({ ok: true, entryId: entry.entryId, title: entry.title, note: r.note }, r.note ? `Note on "${entry.title}": ${r.note}` : `Note on "${entry.title}" cleared`)
})

command('link', 'link <list> <book> [url] [--title "…"]', 'Set a link about a book on a list: a bookshop, a review, anything about it. Without a url it is cleared. The page title is looked up unless --title is given.', async ({ pos, flags }) => {
  const slug = await resolveList(pos[0])
  const entry = resolveEntry(await getList(slug), pos[1])
  const url = flags.url !== undefined ? str(flags.url) : (pos[2] ?? '')
  const body = { link: url }
  if (flags.title !== undefined) body.linkTitle = str(flags.title)
  const r = await api('PATCH', `/api/entries/${entry.entryId}`, { auth: true, body })
  return out(
    { ok: true, entryId: entry.entryId, title: entry.title, link: r.link },
    r.link ? `Link on "${entry.title}": ${r.link.url}${r.link.title ? ` (${r.link.title})` : ''}` : `Link on "${entry.title}" cleared`,
  )
})

/** Copy books to another list (or a new one); with move, they go off the first list */
async function copyOrMove({ pos, flags }, move) {
  const from = await resolveList(pos[0])
  const source = await getList(from)
  const refs = pos.slice(1)
  if (!refs.length) throw new CliError(`Which books? Give their numbers, entry ids or titles, or "all"`)
  const entries = refs.length === 1 && refs[0] === 'all' ? source.books : refs.map((r) => resolveEntry(source, r))
  const bookIds = [...new Set(entries.map((e) => e.bookId))]
  let target
  if (flags.to) {
    const slug = await resolveList(str(flags.to))
    if (slug === from) throw new CliError('That is the same list')
    const r = await api('POST', `/api/lists/${slug}/entries`, { auth: true, body: { bookIds } })
    target = { slug, ...r }
  } else if (flags.new || flags.name !== undefined) {
    const title = newName(flags) || source.title
    const r = await api('POST', '/api/lists', { auth: true, body: { title, bookIds } })
    target = { slug: r.slug, added: r.count, already: 0 }
  } else throw new CliError('Where to? Add --to <list> or --new [--name <name>]')
  if (move) for (const e of entries) await api('DELETE', `/api/entries/${e.entryId}`, { auth: true })
  return out(
    { ok: true, from, to: target, books: entries.map((e) => ({ title: e.title, author: e.author })) },
    `${move ? 'Moved' : 'Copied'} ${plural(entries.length, 'book', 'books')} to ${target.slug}${target.already ? ` (${target.already} were already there)` : ''}`,
  )
}

command('copy', 'copy <list> <book>…|all (--to <list> | --new [--name <name>])', 'Also put books from a list on another list (yours, or a new one). The books stay where they are. Works for anyone\'s list.', (a) => copyOrMove(a, false))
command('move', 'move <list> <book>… (--to <list> | --new [--name <name>])', 'Move books from one of your lists to another.', (a) => copyOrMove(a, true))

const SORTS = ['title', 'author', 'newest', 'oldest']
command(
  'order',
  'order <list> (--by title|author|newest|oldest | <book>… in the new order)',
  'Change the order of the books: sort them, or name some books to put them first in that order.',
  async ({ pos, flags }) => {
    const slug = await resolveList(pos[0])
    const l = await getList(slug)
    let books = [...l.books]
    if (flags.by) {
      const by = str(flags.by)
      if (!SORTS.includes(by)) throw new CliError(`--by is one of ${SORTS.join(', ')}`)
      const cmp = new Intl.Collator(LANG, { sensitivity: 'base', numeric: true }).compare
      const bare = (t) => t.replace(/^(de|het|een|the|a|an)\s+/i, '')
      const surname = (a) => {
        const w = (a ?? '').trim().split(/\s+/)
        return `${w.at(-1) ?? ''} ${w.slice(0, -1).join(' ')}`
      }
      if (by === 'title') books.sort((a, b) => cmp(bare(a.title), bare(b.title)))
      if (by === 'author') books.sort((a, b) => cmp(surname(a.author), surname(b.author)) || cmp(a.title, b.title))
      if (by === 'newest') books.sort((a, b) => b.addedAt.localeCompare(a.addedAt))
      if (by === 'oldest') books.sort((a, b) => a.addedAt.localeCompare(b.addedAt))
    } else {
      const first = pos.slice(1).map((r) => resolveEntry(l, r))
      if (!first.length) throw new CliError('Give --by, or the books in their new order')
      const ids = new Set(first.map((e) => e.entryId))
      books = [...first, ...books.filter((b) => !ids.has(b.entryId))]
    }
    await api('PUT', `/api/lists/${slug}/order`, { auth: true, body: { ids: books.map((b) => b.entryId) } })
    return out({ ok: true, slug, books }, () => books.map(bookLine).join('\n'))
  },
)

// --- Together -------------------------------------------------------------

command('invite', 'invite <list> [--new | --off]', 'The invitation link to keep a list together: who opens it can add and remove books. --new makes a new link (the old one stops working), --off turns it off.', async ({ pos, flags }) => {
  const slug = await resolveList(pos[0])
  if (flags.off) {
    await api('DELETE', `/api/lists/${slug}/invite`, { auth: true })
    return out({ ok: true, inviteUrl: null }, 'Invitation link turned off')
  }
  const l = await getList(slug)
  if (l.inviteUrl && !flags.new) return out({ inviteUrl: l.inviteUrl }, l.inviteUrl)
  const { token } = await api('POST', `/api/lists/${slug}/invite`, { auth: true })
  const url = `${SITE}/mee/${token}`
  return out({ inviteUrl: url }, url)
})

command('join', 'join <invitation link or code>', 'Join a list someone invited you to keep together.', async ({ pos }) => {
  const raw = pos[0]
  if (!raw) throw new CliError('Usage: rangeur join <invitation link>')
  const token = raw.includes('/mee/') ? raw.split('/mee/')[1].split(/[?#/]/)[0] : raw
  const { slug } = await api('POST', `/api/mee/${encodeURIComponent(token)}`, { auth: true })
  const l = await getList(slug)
  return out(l, (x) => (x.isOwner ? `"${x.title}" is your own list: ${x.url}` : `You now keep "${x.title}" together: ${x.url}`))
})

command('leave', 'leave <list>', 'Stop keeping a list together. The books you added stay on it.', async ({ pos }) => {
  const slug = await resolveList(pos[0])
  if ((await getList(slug)).isOwner) throw new CliError('This is your own list, so you cannot leave it (see: rangeur delete)')
  await api('DELETE', `/api/lists/${slug}/members/me`, { auth: true })
  return out({ ok: true, slug }, 'You left the list')
})

command('kick', 'kick <list> <name or user id>', 'Owner: someone no longer keeps the list with you. Their books stay.', async ({ pos }) => {
  const slug = await resolveList(pos[0])
  const l = await getList(slug)
  const who = pos.slice(1).join(' ').toLowerCase()
  const member = l.team.find((m) => !m.isOwner && (m.userId === who || m.name.toLowerCase() === who || m.handle === who))
  if (!member) throw new CliError(`No one called "${who}" keeps this list (${l.team.filter((m) => !m.isOwner).map((m) => m.name).join(', ') || 'only you'})`)
  await api('DELETE', `/api/lists/${slug}/members/${member.userId}`, { auth: true })
  return out({ ok: true, removed: member }, `${member.name} no longer keeps this list`)
})

// --- Finding books -----------------------------------------------------------

command('search', 'search <title or author>', 'Look up books (Open Library, Google Books).', async ({ pos }) => {
  const q = pos.join(' ').trim()
  if (!q) throw new CliError('Usage: rangeur search <words>')
  const { works } = await api('GET', '/api/works/search', { query: { q } })
  return out({ works }, () => works.map((w, i) => bookLine(w, i) + (w.workId ? `  ${w.workId}` : '')).join('\n') || 'Nothing found')
})

command('isbn', 'isbn <isbn>', 'A book by its ISBN.', async ({ pos }) => {
  const digits = (pos[0] ?? '').replace(/[-\s]/g, '')
  if (!ISBN.test(digits)) throw new CliError('Usage: rangeur isbn <isbn>')
  const { isbn, work } = await api('GET', `/api/isbn/${digits}`)
  if (!work) throw new CliError(`No book found for ISBN ${isbn ?? digits}`)
  return out({ ...work, isbn }, (b) => bookLine(b, 0).trimStart())
})

command('about', 'about <list> <book>', 'What a book is about (Wikipedia, Open Library, Google Books).', async ({ pos }) => {
  const l = await getList(await resolveList(pos[0]))
  const entry = resolveEntry(l, pos.slice(1).join(' ') || undefined)
  const { about } = await api('GET', `/api/books/${entry.bookId}/about`, { query: { lang: LANG } })
  return out({ title: entry.title, author: entry.author, about }, () => (about ? `${entry.title}\n\n${about.text}${about.source ? `\n\nSource: ${about.source.name} ${about.source.url}` : ''}` : 'No description found'))
})

command(
  'import',
  'import <link | file | -> [--titles] [--to <list> | --new [--name <name>]] [--min-confidence 0.6] [--unmatched]',
  'Find the books in a web page, a text, a Goodreads/StoryGraph export (CSV) or a file with one title per line (--titles), and optionally save them.',
  async ({ pos, flags }) => {
    const arg = pos.join(' ').trim()
    if (!arg) throw new CliError('Usage: rangeur import <link | file | ->')
    let input = arg
    if (arg === '-') input = readFileSync(0, 'utf8')
    else if (!/^https?:\/\//.test(arg) && existsSync(arg) && statSync(arg).isFile()) input = readFileSync(arg, 'utf8')
    note('Reading…')
    const r = await api('POST', '/api/import', { auth: true, body: { input, titles: !!flags.titles }, stream: true })
    const result = await saveFound(await collectStream(r), flags, 'Import')
    return out(result, foundText)
  },
)

const IMAGE_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.heic': 'image/heic', '.heif': 'image/heif', '.gif': 'image/gif' }
command(
  'scan',
  'scan <photo>… [--to <list> | --new [--name <name>]] [--min-confidence 0.6] [--unmatched]',
  'Read the books in photos of a bookcase or a pile of books (up to 4 photos of 10 MB), and optionally save them.',
  async ({ pos, flags }) => {
    if (!pos.length) throw new CliError('Usage: rangeur scan <photo>…')
    const form = new FormData()
    for (const file of pos) {
      if (!existsSync(file)) throw new CliError(`No such file: ${file}`)
      const type = IMAGE_TYPES[extname(file).toLowerCase()]
      if (!type) throw new CliError(`Not a photo: ${file}`)
      form.append('image', new Blob([readFileSync(file)], { type }), basename(file))
    }
    note('Reading the photo…')
    const r = await api('POST', '/api/recognize', { auth: true, form, stream: true })
    const result = await saveFound(await collectStream(r), flags, LANG === 'en' ? 'My books' : 'Mijn boeken')
    return out(result, foundText)
  },
)

command('where', 'where <list> <book>', 'Which of your lists a book is on (another edition of the same book counts too).', async ({ pos }) => {
  const l = await getList(await resolveList(pos[0]))
  const entry = resolveEntry(l, pos.slice(1).join(' ') || undefined)
  const { lists } = await api('GET', '/api/me/lists', { auth: true, query: { book: entry.bookId } })
  const on = lists.filter((x) => x.has)
  return out({ title: entry.title, lists: on }, () => (on.length ? `"${entry.title}" is on: ${on.map((x) => `${x.title} (${x.slug})`).join(', ')}` : `"${entry.title}" is on none of your lists`))
})

command('geocode', 'geocode <postcode or place>', 'Coordinates of a postcode or place.', async ({ pos }) => {
  const hit = await api('GET', '/api/geocode', { query: { q: pos.join(' ') } })
  return out(hit, (h) => `${h.lat}, ${h.lng}${h.label ? `  ${h.label}` : ''}`)
})

command('status', 'status', 'Whether the site and its book sources work, and whether you are logged in.', async () => {
  const [site, token] = await Promise.all([api('GET', '/api/status').catch((e) => ({ error: e.message })), accessToken().catch(() => null)])
  const s = readJson(SESSION_FILE)
  return out({ site: SITE, version: VERSION, loggedIn: !!token, email: s?.email ?? null, status: site }, () => `${SITE}\nLogged in: ${token ? s?.email ?? 'yes' : 'no'}\n${JSON.stringify(site, null, 2)}`)
})

command('help', 'help [command]', 'This help.', async ({ pos }) => {
  if (pos[0] && help[pos[0]]) return out(help[pos[0]], (h) => `rangeur ${h.usage}\n\n${h.description}`)
  return out({ commands: help }, () => HELP)
})

const HELP = `Rangeur ${VERSION}: book lists from the command line (${SITE})

Usage: rangeur <command> [arguments] [--json] [--lang nl|en] [--site <url>]

${Object.entries(help)
  .map(([, h]) => `  ${h.usage}\n      ${h.description}`)
  .join('\n')}

A <list> is its code (xje8w98wn2), its link, or the name of one of your lists.
A <book> on a list is its number (see show), its entry id or a piece of its title.

Output is JSON with --json, or whenever stdout is not a terminal.
Exit codes: 0 ok, 1 error, 2 not logged in.
Session: ${SESSION_FILE} (or set RANGEUR_HOME). API token: RANGEUR_TOKEN=rg_… (make one on your profile, under "API & CLI"). Other site: RANGEUR_SITE or --site.`

// ---------------------------------------------------------------------------

async function main() {
  const { pos, flags } = parseArgs(process.argv.slice(2))
  JSON_OUT = flags.json === true || (!process.stdout.isTTY && flags.pretty !== true)
  if (flags.site) SITE = sameSite(str(flags.site))
  if (flags.lang) LANG = str(flags.lang) === 'en' ? 'en' : 'nl'
  if (flags.version) return out({ version: VERSION }, VERSION)
  const name = pos.shift() ?? 'help'
  const fn = commands[name]
  if (!fn) throw new CliError(`Unknown command "${name}". See: rangeur help`)
  if (flags.help) return commands.help({ pos: [name], flags })
  await fn({ pos, flags })
}

main().catch((e) => {
  const err = e instanceof CliError ? e : new CliError(e?.message ?? String(e))
  if (JSON_OUT) process.stdout.write(JSON.stringify({ error: err.message, ...(err.extra ?? {}) }) + '\n')
  else process.stderr.write(`rangeur: ${err.message}\n`)
  process.exit(err.code ?? 1)
})
