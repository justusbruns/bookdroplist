'use client'

import { useState } from 'react'
import { Share2, Check } from 'lucide-react'
import { Button } from './ui/Button'

export default function ShareButton({ path, title, size = 'default', variant = 'outline', label = 'Delen' }: {
  path: string
  title: string
  size?: 'sm' | 'default' | 'lg' | 'xl'
  variant?: 'default' | 'outline'
  label?: string
}) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = new URL(path, window.location.origin).toString()
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch {
        /* cancelled: fall back to copy */
      }
    }
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Button variant={variant} size={size} onClick={share}>
      {copied ? <Check /> : <Share2 />}
      {copied ? 'Link gekopieerd' : label}
    </Button>
  )
}
