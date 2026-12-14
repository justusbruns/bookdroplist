'use client'

import { useState } from 'react'
import { Check, ChevronDown, Copy, Download } from 'lucide-react'
import { Button, buttonClass } from '@/components/ui/Button'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  { copy: 'Kopieer instructies', copied: 'Gekopieerd', download: 'Download SKILL.md', show: 'Bekijk de instructies' },
  { copy: 'Copy instructions', copied: 'Copied', download: 'Download SKILL.md', show: 'Read the instructions' },
)

/** The full instructions: copy them, download them as a skill, or read them first */
export default function AgentInstructions({ text, downloadHref }: { text: string; downloadHref: string }) {
  const t = useT(m)
  const [copied, setCopied] = useState(false)
  async function copy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button onClick={copy} size="lg">
          {copied ? <Check /> : <Copy />} {copied ? t.copied : t.copy}
        </Button>
        <a href={downloadHref} download="SKILL.md" className={buttonClass('outline', 'lg')}>
          <Download /> {t.download}
        </a>
      </div>
      <details className="group mt-3">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" /> {t.show}
        </summary>
        <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">{text}</pre>
      </details>
    </div>
  )
}
