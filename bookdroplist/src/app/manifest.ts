import type { MetadataRoute } from 'next'
import { messages } from '@/lib/i18n'
import { getLocale } from '@/lib/locale'

const m = messages(
  { description: 'Van boekenplank naar deelbare lijst' },
  { description: 'From bookshelf to shareable list' },
)

// Installable on a phone's home screen. On Android the installed app also
// shows up when sharing a link from the browser: /nieuw reads it at once.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const locale = await getLocale()
  return {
    name: 'Leesplank',
    short_name: 'Leesplank',
    description: m[locale].description,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#155dfb',
    lang: locale,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    share_target: {
      action: '/nieuw',
      method: 'GET',
      params: { title: 'title', text: 'text', url: 'url' },
    },
  } as MetadataRoute.Manifest
}
