import Link from 'next/link'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'
import ThemeToggle from './ThemeToggle'
import LanguageSelect from './i18n/LanguageSelect'
import Logo from './Logo'

const m = messages(
  {
    tagline: 'Maak een foto van je boekenkast en deel je boeken: als lijst, op je eigen pagina of met wie in de buurt woont.',
    motto: 'Aap, noot, mies, en daarna de rest van je boekenkast.',
    product: 'Leesplank',
    add: 'Boeken toevoegen',
    discover: 'Ontdekken',
    login: 'Inloggen',
    profile: 'Profiel',
    info: 'Informatie',
    privacy: 'Privacy',
    terms: 'Voorwaarden',
    contact: 'Contact',
    disclaimer:
      'Boeken op foto’s en in teksten worden door AI herkend: kijk je lijst even na voordat je hem deelt. Titels, beschrijvingen en omslagen komen van Open Library, Google Books en Wikipedia.',
    brand: 'een merk van Convince BV, Amsterdam',
    settings: 'Taal en weergave',
  },
  {
    tagline: 'Take a photo of your bookcase and share your books: as a list, on your own page or with people nearby.',
    motto: 'Named after the Dutch reading board that taught generations to read. Aap, noot, mies, then the rest of your shelves.',
    product: 'Leesplank',
    add: 'Add books',
    discover: 'Discover',
    login: 'Log in',
    profile: 'Profile',
    info: 'Information',
    privacy: 'Privacy',
    terms: 'Terms',
    contact: 'Contact',
    disclaimer:
      'Books in photos and texts are recognised by AI: check your list before you share it. Titles, descriptions and covers come from Open Library, Google Books and Wikipedia.',
    brand: 'a brand of Convince BV, Amsterdam',
    settings: 'Language and appearance',
  },
)

const EMAIL = 'contact@convinceagency.com'

function Column({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <ul className="mt-3 space-y-2 text-sm text-muted-foreground">{children}</ul>
    </div>
  )
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {children}
      </Link>
    </li>
  )
}

export default async function AppFooter({ signedIn }: { signedIn: boolean }) {
  const t = await getT(m)
  return (
    <footer className="mt-auto border-t border-border bg-muted/40 print:hidden">
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-6 md:px-6 md:pt-12">
        <div className="grid grid-cols-2 gap-8 lg:grid-cols-[2fr_1fr_1fr_1.3fr]">
          <div className="col-span-2 max-w-sm lg:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-md text-xl font-bold tracking-tight text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Logo size={30} className="h-7 w-auto" />
              Leesplank
            </Link>
            <p className="mt-3 text-sm text-muted-foreground">{t.tagline}</p>
            <p className="mt-2 font-serif text-sm italic text-muted-foreground">{t.motto}</p>
          </div>
          <Column title={t.product}>
            <FooterLink href="/nieuw">{t.add}</FooterLink>
            <FooterLink href="/ontdek">{t.discover}</FooterLink>
            {signedIn ? <FooterLink href="/profiel">{t.profile}</FooterLink> : <FooterLink href="/inloggen">{t.login}</FooterLink>}
          </Column>
          <Column title={t.info}>
            <FooterLink href="/privacy">{t.privacy}</FooterLink>
            <FooterLink href="/voorwaarden">{t.terms}</FooterLink>
          </Column>
          <Column title={t.contact} className="col-span-2 sm:col-span-1">
            <li>
              <a
                href={`mailto:${EMAIL}`}
                className="break-all rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {EMAIL}
              </a>
            </li>
            <li>
              <address className="not-italic">
                Krugerplein 4-1
                <br />
                1091 KX Amsterdam
              </address>
            </li>
          </Column>
        </div>

        <p className="mt-10 border-t border-border pt-6 text-xs text-muted-foreground">{t.disclaimer}</p>

        <div className="mt-4 flex flex-col-reverse items-center gap-3 sm:flex-row sm:justify-between">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Leesplank · {t.brand}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1" role="group" aria-label={t.settings}>
            <LanguageSelect />
            <ThemeToggle className="whitespace-nowrap" />
          </div>
        </div>
      </div>
    </footer>
  )
}
