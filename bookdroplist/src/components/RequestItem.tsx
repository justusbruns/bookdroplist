'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Mail } from 'lucide-react'
import { Button, buttonClass } from './ui/Button'
import StatusBadge from './StatusBadge'
import { api } from '@/lib/client'
import { isStatus } from '@/lib/status'
import { timeAgo } from '@/lib/time'
import type { IncomingRequest } from '@/lib/types'

export default function RequestItem({ r }: { r: IncomingRequest }) {
  const [handled, setHandled] = useState(!!r.handled_at)
  const subject = `Over "${r.book_title}" (Leesplank)`

  async function markHandled() {
    try {
      await api(`/api/requests/${r.id}`, { method: 'PATCH' })
      setHandled(true)
    } catch {
      /* stays open; the button can be pressed again */
    }
  }

  return (
    <li className={handled ? 'opacity-60' : ''}>
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <p className="text-sm">
            <span className="font-medium">{r.requester_name ?? r.requester_email}</span>
            {r.requester_name && <span className="text-muted-foreground"> · {r.requester_email}</span>}
            <span className="text-muted-foreground"> · {timeAgo(r.created_at)}</span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">{r.book_title}</span>
            {isStatus(r.status) && <StatusBadge status={r.status} />}
            <Link href={`/l/${r.list_slug}`} className="text-muted-foreground hover:underline">uit {r.list_name}</Link>
          </p>
          <p className="mt-2 rounded-md bg-muted px-3 py-2 text-sm">{r.message}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <a
            href={`mailto:${r.requester_email}?subject=${encodeURIComponent(subject)}`}
            className={buttonClass('default', 'sm')}
          >
            <Mail /> Antwoord
          </a>
          {!handled && (
            <Button variant="outline" size="sm" onClick={markHandled}>
              <Check /> Afgehandeld
            </Button>
          )}
        </div>
      </div>
    </li>
  )
}
