'use client'

import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { cn } from '@/lib/cn'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages({ copy: 'Kopieer', copied: 'Gekopieerd' }, { copy: 'Copy', copied: 'Copied' })

/** Text to hand over as it is (a command, a prompt), with a copy button */
export default function CopyBlock({ text, className, mono = true }: { text: string; className?: string; mono?: boolean }) {
  const t = useT(m)
  const [copied, setCopied] = useState(false)
  async function copy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className={cn('flex items-start gap-2 rounded-lg bg-muted p-3', className)}>
      <p className={cn('min-w-0 flex-1 select-all break-words text-sm', mono && 'font-mono text-[13px]')}>{text}</p>
      <button
        type="button"
        onClick={copy}
        className="-m-1 inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-accent"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        {copied ? t.copied : t.copy}
      </button>
    </div>
  )
}
