'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { Button } from '../ui/Button'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    confirm: 'Wil je deze lijst niet meer samen beheren? De boeken die je toevoegde blijven staan.',
    error: 'Er ging iets mis',
    leave: 'Verlaten',
  },
  {
    confirm: 'Stop keeping this list together? The books you added will stay on it.',
    error: 'Something went wrong',
    leave: 'Leave',
  },
)

/** A member stops keeping the list; their books stay on it */
export default function LeaveButton({ slug }: { slug: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const t = useT(m)

  async function leave() {
    if (!confirm(t.confirm)) return
    setBusy(true)
    try {
      await api(`/api/lists/${slug}/members/me`, { method: 'DELETE' })
      router.refresh()
    } catch (err) {
      alert(errorText(err, t.error))
      setBusy(false)
    }
  }

  return (
    <Button variant="outline" onClick={leave} disabled={busy}>
      <LogOut /> {t.leave}
    </Button>
  )
}
