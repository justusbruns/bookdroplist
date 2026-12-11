'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Camera, Library, LogIn, Search } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Mobile menu: a floating pill within thumb reach. Search · new photo (filled,
 * in the middle) · my lists or sign in. Icons only; labels as aria-label.
 */
export default function MobileTabBar({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname()

  useEffect(() => {
    document.body.classList.add('has-tab-bar')
    return () => document.body.classList.remove('has-tab-bar')
  }, [])

  const item = (active: boolean) =>
    cn(
      'grid h-11 w-11 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
    )

  return (
    <nav
      aria-label="Menu"
      className="fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-6 rounded-full border border-border bg-card/90 px-6 py-1 shadow-lg backdrop-blur-md md:hidden"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <Link href="/zoek" className={item(pathname.startsWith('/zoek'))} aria-label="Zoeken" title="Zoeken">
        <Search className="h-6 w-6" strokeWidth={1.6} />
      </Link>
      <Link
        href="/"
        className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        aria-label="Foto maken"
        title="Foto maken"
      >
        <Camera className="h-6 w-6" strokeWidth={2} />
      </Link>
      {signedIn ? (
        <Link href="/mijn" className={item(pathname.startsWith('/mijn'))} aria-label="Mijn lijsten" title="Mijn lijsten">
          <Library className="h-6 w-6" strokeWidth={1.6} />
        </Link>
      ) : (
        <Link href="/inloggen" className={item(pathname.startsWith('/inloggen'))} aria-label="Inloggen" title="Inloggen">
          <LogIn className="h-6 w-6" strokeWidth={1.6} />
        </Link>
      )}
    </nav>
  )
}
