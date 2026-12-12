import Link from 'next/link'
import { Library, LogIn, Plus, Search } from 'lucide-react'
import { LinkButton } from './ui/Button'
import MobileTabBar from './MobileTabBar'
import Logo from './Logo'
import Avatar from './profile/Avatar'

/** Top bar: logo + wordmark; on desktop also the menu. On phones the menu is the floating tab bar. */
export default function AppHeader({ email }: { email: string | null }) {
  const signedIn = !!email
  return (
    <>
      <header className="fixed inset-x-0 top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 md:h-16 md:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md text-xl font-bold tracking-tight text-primary transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-2xl"
            aria-label="Leesplank, naar de start"
          >
            <Logo size={34} priority className="h-7 w-auto md:h-8" />
            Leesplank
          </Link>

          {email && (
            <Link
              href="/profiel"
              aria-label="Profiel"
              title="Profiel"
              className="ml-auto grid size-11 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:order-last md:ml-2"
            >
              <Avatar email={email} className="size-9 text-sm" />
            </Link>
          )}
          <nav className="hidden items-center gap-1 md:ml-auto md:flex" aria-label="Menu">
            <LinkButton href="/zoek" variant="ghost">
              <Search /> Zoeken
            </LinkButton>
            {signedIn ? (
              <LinkButton href="/" variant="ghost">
                <Library /> Mijn lijsten
              </LinkButton>
            ) : (
              <LinkButton href="/inloggen" variant="ghost">
                <LogIn /> Inloggen
              </LinkButton>
            )}
            <LinkButton href="/nieuw" className="ml-2">
              <Plus /> Nieuwe lijst
            </LinkButton>
          </nav>
        </div>
      </header>
      {/* Fixed rather than sticky: iOS Safari let the sticky bar scroll away. This keeps its place. */}
      <div aria-hidden className="h-14 shrink-0 md:h-16" />
      <MobileTabBar signedIn={signedIn} />
    </>
  )
}
