import Link from 'next/link'
import { cn } from '@/lib/cn'
import { messages } from '@/lib/i18n'
import { getT } from '@/lib/locale'

const m = messages(
  { mine: 'Mijn lijsten', discover: 'Ontdekken', library: 'Bibliotheek' },
  { mine: 'My lists', discover: 'Discover', library: 'Library' },
)

/** Bibliotheek: my lists and everyone's public lists, as two tabs */
export default async function LibraryTabs({ active, mineCount }: { active: 'mine' | 'discover'; mineCount?: number }) {
  const t = await getT(m)
  const tabs = [
    { key: 'mine', href: '/', label: t.mine, count: mineCount },
    { key: 'discover', href: '/ontdek', label: t.discover },
  ] as const
  return (
    <nav className="flex w-full rounded-full bg-muted p-1 sm:w-fit" aria-label={t.library}>
      {tabs.map((tab) => {
        const current = tab.key === active
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none',
              current ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
            {'count' in tab && tab.count !== undefined && (
              <span className="text-xs tabular-nums text-muted-foreground">{tab.count}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
