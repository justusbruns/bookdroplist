'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { THEME_KEY, applyTheme, type ThemeChoice } from '@/lib/theme'
import { cn } from '@/lib/cn'

const ORDER: ThemeChoice[] = ['system', 'light', 'dark']
const LABEL: Record<ThemeChoice, string> = {
  system: 'Thema: volgt je apparaat',
  light: 'Thema: licht',
  dark: 'Thema: donker',
}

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

/** Cycles: apparaat → licht → donker */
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

  const Icon = choice === 'light' ? Sun : choice === 'dark' ? Moon : Monitor
  const next = ORDER[(ORDER.indexOf(choice) + 1) % ORDER.length]

  return (
    <button
      type="button"
      onClick={() => save(next)}
      aria-label={`${LABEL[choice]}. Wissel naar ${LABEL[next].replace('Thema: ', '')}`}
      title={LABEL[choice]}
      className={cn(
        'grid size-10 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <Icon className="size-5" strokeWidth={1.8} />
    </button>
  )
}
