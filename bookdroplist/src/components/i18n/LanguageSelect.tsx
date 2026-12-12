'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Languages } from 'lucide-react'
import { LANG_COOKIE, LOCALES, LOCALE_NAMES, isLocale, messages, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/cn'
import { useLocale, useT } from './LocaleProvider'

const m = messages({ label: 'Taal' }, { label: 'Language' })

export function setLanguage(locale: Locale) {
  document.cookie = `${LANG_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`
  document.documentElement.lang = locale
}

/** Choose the site's language; the page renders again in it */
export default function LanguageSelect({ className, id }: { className?: string; id?: string }) {
  const locale = useLocale()
  const t = useT(m)
  const router = useRouter()
  const [pending, start] = useTransition()

  return (
    <label
      className={cn(
        'relative inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-within:ring-2 focus-within:ring-ring',
        pending && 'opacity-60',
        className,
      )}
    >
      <Languages className="size-4" strokeWidth={1.8} aria-hidden />
      <span className="sr-only">{t.label}</span>
      <select
        id={id}
        value={locale}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value
          if (!isLocale(next)) return
          setLanguage(next)
          start(() => router.refresh())
        }}
        className="cursor-pointer appearance-none bg-transparent pr-1 text-sm outline-none"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  )
}
