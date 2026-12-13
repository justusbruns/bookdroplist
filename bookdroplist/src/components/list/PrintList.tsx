import { messages } from '@/lib/i18n'
import { getLocale, getT } from '@/lib/locale'
import { bookCount } from '@/lib/text'
import Logo from '../Logo'

const m = messages(
  { scan: 'Scan voor de lijst met omslagen, of ga naar' },
  { scan: 'Scan for the list with covers, or go to' },
)

/** The list on paper: only shown when printing. Titles to tick off, and a QR code back to the list. */
export default async function PrintList({ title, description, books, url, qrSvg }: {
  title: string
  description: string | null
  books: { title: string; author: string; year: number | null }[]
  url: string
  qrSvg: string
}) {
  const [t, locale] = await Promise.all([getT(m), getLocale()])
  return (
    <section className="hidden bg-white text-black print:block">
      <div className="flex items-start justify-between gap-6 border-b border-black/20 pb-4">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl font-semibold leading-tight">{title}</h1>
          {description && <p className="mt-1 text-sm">{description}</p>}
          <p className="mt-1 text-sm text-black/60">{bookCount(books.length, locale)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-[#155dfb]">
          <Logo size={22} className="h-5 w-auto" />
          Leesplank
        </div>
      </div>
      <ol className="mt-4 columns-2 gap-8 text-sm">
        {books.map((b, i) => (
          <li key={i} className="flex break-inside-avoid gap-2 py-1">
            <span className="w-6 shrink-0 text-right text-black/50">{i + 1}.</span>
            <span>
              <span className="font-medium">{b.title}</span>
              {b.author && <span className="text-black/70"> — {b.author}</span>}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex break-inside-avoid items-center gap-4 border-t border-black/20 pt-4">
        <div className="size-24 shrink-0 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <p className="text-sm">
          {t.scan}
          <br />
          <span className="font-mono font-medium">{url.replace(/^https?:\/\//, '')}</span>
        </p>
      </div>
    </section>
  )
}
