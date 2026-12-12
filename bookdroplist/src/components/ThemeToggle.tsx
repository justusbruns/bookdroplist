'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { THEME_KEY, applyTheme, type ThemeChoice } from '@/lib/theme'
import { cn } from '@/lib/cn'
import { messages } from '@/lib/i18n'
import { useT } from './i18n/LocaleProvider'

const ORDER: ThemeChoice[] = ['system', 'light', 'dark']
const m = messages(
  {
    system: 'Thema: volgt je apparaat',
    light: 'Thema: licht',
    dark: 'Thema: donker',
    prefix: 'Thema: ',
    switchTo: (to: string) => `Wissel naar ${to}`,
  },
  {
    system: 'Theme: follows your device',
    light: 'Theme: light',
    dark: 'Theme: dark',
    prefix: 'Theme: ',
    switchTo: (to: string) => `Switch to ${to}`,
  },
)

const listeners = new Set<() => void>()

function read(): ThemeChoice {
  const v = localStorage.getItem(THEME_KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function save(choice: ThemeChoice) {
  if (choice === 'system') localStorage.removeItem(THEME_KEY)
  else localStorage.setItem(THEME_KEY, choice)
  applyTheme(choice)
  listeners.forEach((l) => l())
}

/** Cycles: device → light → dark */
export default function ThemeToggle({ className }: { className?: string }) {
  const choice = useSyncExternalStore(subscribe, read, () => 'system' as ThemeChoice)

  // Follow the system setting live while the choice is "system"
  useEffect(() => {
    if (choice !== 'system') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [choice])

  const t = useT(m)
  const LABEL: Record<ThemeChoice, string> = { system: t.system, light: t.light, dark: t.dark }
  const Icon = choice === 'light' ? Sun : choice === 'dark' ? Moon : Monitor
  const next = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length]

  return (
    <button
      type="button"
      onClick={() => save(next)}
      aria-label={`${LABEL[choice]}. ${t.switchTo(LABEL[next].replace(t.prefix, ''))}`}
      title={LABEL[choice]}
      className={cn(
        'inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <Icon className="size-4" strokeWidth={1.8} />
      {LABEL[choice]}
    </button>
  )
}
