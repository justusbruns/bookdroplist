'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Library, LogIn, Plus, User } from 'lucide-react'
import { cn } from '@/lib/cn'
import { ADD_WAYS, type AddWay } from './flow/addOptions'
import { setPendingPhotos } from '@/lib/pendingPhotos'
import { messages } from '@/lib/i18n'
import { useLocale } from './i18n/LocaleProvider'

const m = messages(
  {
    add: 'Boeken toevoegen',
    addToList: 'Boeken toevoegen aan deze lijst',
    close: 'Sluiten',
    menu: 'Menu',
    library: 'Bibliotheek',
    profile: 'Profiel',
    login: 'Inloggen',
  },
  {
    add: 'Add books',
    addToList: 'Add books to this list',
    close: 'Close',
    menu: 'Menu',
    library: 'Library',
    profile: 'Profile',
    login: 'Log in',
  },
)

/**
 * Mobile menu: a floating pill within thumb reach, as in Chef Amai: library
 * (my lists and Ontdekken) · plus · profile, or sign in for visitors. The plus fans out the five ways to add
 * books; on a list page they add to that list. Icons only; labels as aria-label.
 */
export default function MobileTabBar({ email }: { email: string | null }) {
  const signedIn = !!email
  const locale = useLocale()
  const t = m[locale]
  const router = useRouter()
  const pathname = usePathname()
  const onList = pathname.match(/^\/l\/([^/]+)/)?.[1] ?? null
  const photoInput = useRef<HTMLInputElement>(null)
  const tap = useRef(0)
  const [open, setOpen] = useState(false)

  // A new page closes the menu
  const [seenPath, setSeenPath] = useState(pathname)
  if (pathname !== seenPath) {
    setSeenPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    document.body.classList.add('has-tab-bar')
    return () => document.body.classList.remove('has-tab-bar')
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  /** /nieuw for one way; the t= makes the same choice twice in a row count again */
  function go(way: AddWay) {
    const q = new URLSearchParams({ via: way, t: String(++tap.current) })
    if (onList) q.set('naar', onList)
    setOpen(false)
    router.push(`/nieuw?${q}`)
  }

  function choose(way: AddWay) {
    // The photo picker must open within the tap itself, before the page changes
    if (way === 'photo') photoInput.current?.click()
    else go(way)
  }

  const item = (active: boolean) =>
    cn(
      'grid h-11 w-11 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
    )

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal aria-label={t.add}>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setOpen(false)}
            className="add-menu-backdrop absolute inset-0 bg-background/75 backdrop-blur-sm"
          />
          <ul
            className="absolute inset-x-0 flex flex-col-reverse items-center gap-2.5 px-6"
            style={{ bottom: 'calc(max(0.75rem, env(safe-area-inset-bottom)) + 4.25rem)' }}
          >
            {ADD_WAYS.map(({ way, icon: Icon, label }, i) => (
              <li key={way} className="add-menu-item" style={{ animationDelay: `${i * 35}ms` }}>
                <button
                  type="button"
                  onClick={() => choose(way)}
                  className="flex h-12 w-64 items-center gap-3 rounded-full border border-border bg-card py-1 pl-1.5 pr-5 text-sm font-medium shadow-lg transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </span>
                  {label[locale]}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <nav
        aria-label={t.menu}
        className="fixed left-1/2 z-50 flex -translate-x-1/2 items-center gap-6 rounded-full print:hidden border border-border bg-card/90 px-6 py-1 shadow-lg backdrop-blur-md md:hidden"
        style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <Link
          href={signedIn ? '/' : '/ontdek'}
          className={item(pathname === '/' || pathname.startsWith('/ontdek'))}
          aria-label={t.library}
          title={t.library}
        >
          <Library className="h-6 w-6" strokeWidth={1.6} />
        </Link>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? t.close : onList ? t.addToList : t.add}
          aria-expanded={open}
          aria-haspopup="dialog"
          className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Plus className={cn('h-6 w-6 transition-transform duration-200', open && 'rotate-45')} strokeWidth={2.2} />
        </button>
        {signedIn ? (
          <Link href="/profiel" className={item(pathname.startsWith('/profiel'))} aria-label={t.profile} title={t.profile}>
            <User className="h-6 w-6" strokeWidth={1.6} />
          </Link>
        ) : (
          <Link href="/inloggen" className={item(pathname.startsWith('/inloggen'))} aria-label={t.login} title={t.login}>
            <LogIn className="h-6 w-6" strokeWidth={1.6} />
          </Link>
        )}
      </nav>

      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []).slice(0, 4)
          e.target.value = ''
          if (!files.length) return
          setPendingPhotos(files)
          go('photo')
        }}
      />
    </>
  )
}
