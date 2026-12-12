'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Alert from '@/components/ui/Alert'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '@/components/i18n/LocaleProvider'

const m = messages(
  { failed: 'Er ging iets mis', join: 'Doe mee' },
  { failed: 'Something went wrong', join: 'Join' },
)

export default function JoinButton({ token }: { token: string }) {
  const t = useT(m)
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function join() {
    setBusy(true)
    setError(null)
    try {
      const { slug } = await api<{ slug: string }>(`/api/mee/${token}`, { method: 'POST' })
      router.push(`/l/${slug}`)
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.failed))
      setBusy(false)
    }
  }

  return (
    <>
      {error && <Alert className="mb-4 text-left">{error}</Alert>}
      <Button size="lg" onClick={join} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <UserPlus />} {t.join}
      </Button>
    </>
  )
}
