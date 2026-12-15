'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Loader2 } from 'lucide-react'
import { ActionRow } from '../ui/ActionList'
import { errorText } from '@/lib/client'
import { shrinkImage } from '@/lib/shrinkImage'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    add: 'Eigen cover kiezen',
    replace: 'Andere cover kiezen',
    busy: 'Cover uploaden',
    failed: 'Uploaden lukte niet',
  },
  {
    add: 'Choose your own cover',
    replace: 'Choose another cover',
    busy: 'Uploading cover',
    failed: 'Uploading failed',
  },
)

/** A photo of the cover, taken or picked, for a book on a list you keep */
export function CoverUpload({ bookId, hasCover, onUploaded, onError }: {
  bookId: string
  hasCover: boolean
  onUploaded: (coverUrl: string) => void
  onError: (message: string | null) => void
}) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const t = useT(m)

  async function upload(file: File) {
    setBusy(true)
    onError(null)
    try {
      const form = new FormData()
      // A cover needs no more than this: small and sharp enough on any screen
      form.append('cover', await shrinkImage(file, 1000), 'cover.jpg')
      const res = await fetch(`/api/books/${bookId}/cover`, { method: 'POST', body: form })
      const data = (await res.json().catch(() => ({}))) as { coverUrl?: string; error?: string }
      if (!res.ok || !data.coverUrl) throw new Error(data.error ?? '')
      onUploaded(data.coverUrl)
      router.refresh()
    } catch (err) {
      onError(errorText(err, t.failed))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <ActionRow onClick={() => input.current?.click()} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <Camera />} {busy ? t.busy : hasCover ? t.replace : t.add}
      </ActionRow>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void upload(file)
        }}
      />
    </>
  )
}
