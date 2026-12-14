import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChevronRight, Library, LogOut } from 'lucide-react'
import { getSession } from '@/lib/session'
import { db, ensureHandle } from '@/lib/api'
import { getMyLists } from '@/lib/lists'
import { bookCount } from '@/lib/text'
import Avatar from '@/components/profile/Avatar'
import NameForm from '@/components/profile/NameForm'
import PublicPage from '@/components/profile/PublicPage'
import { suggestHandle } from '@/lib/handle'
import ThemeToggle from '@/components/ThemeToggle'
import ApiSection, { type ApiToken } from '@/components/profile/ApiSection'
import { apiTokensReady } from '@/lib/apiTokens'
import { agentPrompt } from '@/lib/agent'
import { siteOrigin } from '@/lib/site'
import LanguageSelect from '@/components/i18n/LanguageSelect'
import type { Metadata } from 'next'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'

const m = messages(
  {
    title: 'Profiel',
    myLists: 'Mijn lijsten',
    listCount: (n: number) => (n === 1 ? '1 lijst' : `${n} lijsten`),
    language: 'Taal',
    appearance: 'Weergave',
    logout: 'Uitloggen',
  },
  {
    title: 'Profile',
    myLists: 'My lists',
    listCount: (n: number) => (n === 1 ? '1 list' : `${n} lists`),
    language: 'Language',
    appearance: 'Appearance',
    logout: 'Log out',
  },
)

export async function generateMetadata(): Promise<Metadata> {
  return { title: m[await getLocale()].title }
}

export default async function ProfilePage() {
  const session = await getSession()
  if (!session) redirect('/inloggen?next=/profiel')
  const locale = await getLocale()
  const t = m[locale]

  const client = await db()
  const [{ data: me }, lists, handle, { data: tokenRows }, origin] = await Promise.all([
    client
      .from('users')
      .select('display_name, handle')
      .eq('id', session.userId)
      .maybeSingle<{ display_name: string | null; handle: string | null }>(),
    getMyLists(client, session.userId),
    // Makes sure there is a handle, so the public page below already exists
    ensureHandle(client, session.userId, session.email),
    client
      .from('api_tokens')
      .select('id, name, token_prefix, created_at, last_used_at')
      .is('revoked_at', null)
      .order('created_at', { ascending: false }),
    siteOrigin(),
  ])
  const tokens: ApiToken[] = (tokenRows ?? []).map((r) => ({ id: r.id, name: r.name, prefix: r.token_prefix, createdAt: r.created_at, lastUsedAt: r.last_used_at }))
  const site = (process.env.NEXT_PUBLIC_SITE_URL || origin).replace(/\/+$/, '')
  const name = me?.display_name ?? null
  const books = lists.reduce((n, l) => n + l.bookCount, 0)

  return (
    <main className="page-main mx-auto max-w-xl">
      <div className="flex items-center gap-4">
        <Avatar name={name} email={session.email} className="size-16 text-2xl" />
        <div className="min-w-0">
          <h1 className="page-title truncate">{name ?? t.title}</h1>
          <p className="truncate text-sm text-muted-foreground">{session.email}</p>
        </div>
      </div>

      <section className="card mt-8 p-5">
        <NameForm initial={name} />
      </section>

      <section className="card mt-4 p-5">
        <PublicPage
          initialHandle={handle ?? me?.handle ?? null}
          suggestion={suggestHandle(name ?? session.email)}
          lists={lists.map((l) => ({ slug: l.slug, title: l.title, isPublic: l.isPublic }))}
        />
      </section>

      <Link href="/" className="card mt-4 flex items-center gap-3 p-5 transition-colors hover:bg-muted/50">
        <Library className="size-5 text-primary" />
        <span className="flex-1">
          <span className="block font-medium">{t.myLists}</span>
          <span className="text-sm text-muted-foreground">
            {t.listCount(lists.length)} · {bookCount(books, locale)}
          </span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground" />
      </Link>

      <section className="card mt-4 flex items-center justify-between gap-3 p-5">
        <label htmlFor="profile-language" className="font-medium">
          {t.language}
        </label>
        <LanguageSelect id="profile-language" className="-mr-3" />
      </section>

      <section className="card mt-4 flex items-center justify-between gap-3 p-5">
        <span className="font-medium">{t.appearance}</span>
        <ThemeToggle className="-mr-3" />
      </section>

      <section className="card mt-4 p-5">
        <ApiSection initialTokens={tokens} ready={apiTokensReady()} instructions={agentPrompt(locale, site)} />
      </section>

      <form action="/api/auth/logout" method="post" className="mt-8">
        <button className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md border border-input text-sm font-medium text-destructive hover:bg-destructive/5">
          <LogOut className="size-4" /> {t.logout}
        </button>
      </form>
    </main>
  )
}
