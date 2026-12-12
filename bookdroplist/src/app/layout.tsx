import type { Metadata, Viewport } from 'next'
import { Geist, Crimson_Text } from 'next/font/google'
import AppHeader from '@/components/AppHeader'
import AppFooter from '@/components/AppFooter'
import { getSession } from '@/lib/session'
import { THEME_SCRIPT } from '@/lib/theme'
import { getLocale } from '@/lib/locale'
import { messages } from '@/lib/i18n'
import { LocaleProvider } from '@/components/i18n/LocaleProvider'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const crimson = Crimson_Text({ variable: '--font-crimson', subsets: ['latin'], weight: ['400', '600'] })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

const m = messages(
  {
    title: 'Leesplank: deel je boeken',
    description:
      'Maak een foto van je boekenkast en krijg meteen een lijst van je boeken, om te delen of op je eigen pagina te zetten.',
  },
  {
    title: 'Leesplank: share your books',
    description:
      'Take a photo of your bookcase and get a list of your books right away, to share or to put on your own page.',
  },
)

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale()
  const t = m[locale]
  return {
    title: { default: t.title, template: '%s · Leesplank' },
    description: t.description,
    metadataBase: new URL(siteUrl),
    applicationName: 'Leesplank',
    openGraph: {
      type: 'website',
      locale: locale === 'en' ? 'en_GB' : 'nl_NL',
      alternateLocale: locale === 'en' ? 'nl_NL' : 'en_GB',
      siteName: 'Leesplank',
    },
    icons: {
      icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: '32x32' }],
      apple: '/apple-touch-icon.png',
    },
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#020817' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [session, locale] = await Promise.all([getSession(), getLocale()])
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${geistSans.variable} ${crimson.variable} flex min-h-dvh flex-col antialiased`}>
        <LocaleProvider locale={locale}>
          <AppHeader email={session?.email ?? null} />
          {children}
          <AppFooter signedIn={!!session} />
        </LocaleProvider>
      </body>
    </html>
  )
}
