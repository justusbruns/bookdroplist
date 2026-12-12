'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Camera, Library, LogIn } from 'lucide-react'
import { cn } from '@/lib/cn'
import PhotoButton from './flow/PhotoButton'
import Avatar from './profile/Avatar'

/**
 * Mobile menu: a floating pill within thumb reach. Profile · new photo (filled;
 * opens the camera at once) · my lists, or for visitors new photo · sign in.
 * Icons only; labels as aria-label.
 */
export default function MobileTabBar({ email }: { email: string | null }) {
  const signedIn = !!email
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

  const camera =
    'grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2'

  return (
    <nav
      aria-label="Menu"
      className="fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-6 rounded-full border border-border bg-card/90 px-6 py-1 shadow-lg backdrop-blur-md md:hidden"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      {email && (
        <Link href="/profiel" className={item(pathname.startsWith('/profiel'))} aria-label="Profiel" title="Profiel">
          <Avatar email={email} className="size-7 text-xs" />
        </Link>
      )}
      {signedIn ? (
        <PhotoButton label="Foto maken" className={camera}>
          <Camera className="h-6 w-6" strokeWidth={2} />
        </PhotoButton>
      ) : (
        <Link href="/nieuw" className={camera} aria-label="Foto maken" title="Foto maken">
          <Camera className="h-6 w-6" strokeWidth={2} />
        </Link>
      )}
      {signedIn ? (
        <Link href="/" className={item(pathname === '/')} aria-label="Mijn lijsten" title="Mijn lijsten">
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
