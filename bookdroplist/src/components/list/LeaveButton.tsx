'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { Button } from '../ui/Button'
import { api, errorText } from '@/lib/client'

/** A member stops keeping the list; their books stay on it */
export default function LeaveButton({ slug }: { slug: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function leave() {
    if (!confirm('Wil je deze lijst niet meer samen beheren? De boeken die je toevoegde blijven staan.')) return
    setBusy(true)
    try {
      await api(`/api/lists/${slug}/members/me`, { method: 'DELETE' })
      router.refresh()
    } catch (err) {
      alert(errorText(err))
      setBusy(false)
    }
  }

  return (
    <Button variant="ghost" onClick={leave} disabled={busy}>
      <LogOut /> Verlaten
    </Button>
  )
}
