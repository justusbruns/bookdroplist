import type { Metadata, Viewport } from 'next'
import { Geist, Crimson_Text } from 'next/font/google'
import AppHeader from '@/components/AppHeader'
import AppFooter from '@/components/AppFooter'
import { getSession } from '@/lib/session'
import { THEME_SCRIPT } from '@/lib/theme'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const crimson = Crimson_Text({ variable: '--font-crimson', subsets: ['latin'], weight: ['400', '600'] })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'

export const metadata: Metadata = {
  title: { default: 'Leesplank: deel je boeken', template: '%s · Leesplank' },
  description:
    'Maak een foto van je boekenkast en krijg meteen een lijst van je boeken, om te delen of op je eigen pagina te zetten.',
  metadataBase: new URL(siteUrl),
  applicationName: 'Leesplank',
  openGraph: { type: 'website', locale: 'nl_NL', siteName: 'Leesplank' },
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: '32x32' }],
    apple: '/apple-touch-icon.png',
  },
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
  const session = await getSession()
  return (
    <html lang="nl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${geistSans.variable} ${crimson.variable} flex min-h-dvh flex-col antialiased`}>
        <AppHeader email={session?.email ?? null} />
        {children}
        <AppFooter />
      </body>
    </html>
  )
}
