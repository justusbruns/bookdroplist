import Link from 'next/link'
import { User, Library, LogIn, Plus } from 'lucide-react'
import { LinkButton } from './ui/Button'
import MobileTabBar from './MobileTabBar'
import Logo from './Logo'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  {
    home: 'Leesplank, naar de start',
    menu: 'Menu',
    library: 'Bibliotheek',
    add: 'Boeken toevoegen',
    profile: 'Mijn profiel',
    login: 'Inloggen',
  },
  {
    home: 'Leesplank, home',
    menu: 'Menu',
    library: 'Library',
    add: 'Add books',
    profile: 'My profile',
    login: 'Log in',
  },
)

/** Top bar, scrolls with the page: logo + wordmark on the left; on desktop the menu on the right, adding books last. On phones the menu is the floating tab bar. */
export default async function AppHeader({ email }: { email: string | null }) {
  const signedIn = !!email
  const t = await getT(m)
  return (
    <>
      <header className="border-b border-border bg-card print:hidden">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 md:h-16 md:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md text-xl font-bold tracking-tight text-primary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-2xl"
            aria-label={t.home}
          >
            <Logo size={34} priority className="h-7 w-auto md:h-8" />
            Leesplank
          </Link>

          {/* Desktop, right to left: add books, profile, library */}
          <nav className="hidden items-center gap-1 md:ml-auto md:flex" aria-label={t.menu}>
            <LinkButton href={signedIn ? '/' : '/ontdek'} variant="ghost">
              <Library /> {t.library}
            </LinkButton>
            {signedIn ? (
              <LinkButton href="/profiel" variant="ghost">
                <User /> {t.profile}
              </LinkButton>
            ) : (
              <LinkButton href="/inloggen" variant="ghost">
                <LogIn /> {t.login}
              </LinkButton>
            )}
            <LinkButton href="/nieuw" className="ml-2">
              <Plus /> {t.add}
            </LinkButton>
          </nav>
        </div>
      </header>
      <MobileTabBar email={email} />
    </>
  )
}
