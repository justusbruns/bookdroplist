'use client'

import { createContext, useContext } from 'react'
import type { Locale, Messages } from '@/lib/i18n'

const LocaleContext = createContext<Locale>('nl')

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}

export function useLocale(): Locale {
  return useContext(LocaleContext)
}

/** The texts of one messages() pair in the current language */
export function useT<T>(m: Messages<T>): T {
  return m[useContext(LocaleContext)]
}
