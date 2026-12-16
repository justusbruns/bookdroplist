'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera, Loader2 } from 'lucide-react'
import Avatar from './Avatar'
import { api, errorText } from '@/lib/client'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages(
  {
    choose: 'Kies een profielfoto',
    change: 'Andere profielfoto kiezen',
    remove: 'Weghalen',
    failed: 'Uploaden lukte niet',
  },
  {
    choose: 'Choose a profile photo',
    change: 'Choose another profile photo',
    remove: 'Remove',
    failed: 'Uploading failed',
  },
)

/** A square crop from the middle of the photo, 400 pixels: enough for any screen */
async function squareAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const side = Math.min(bitmap.width, bitmap.height)
  const size = Math.min(400, side)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas
    .getContext('2d')!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
  bitmap.close()
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.88))
}

/** The profile photo, with a camera button to choose another */
export default function AvatarUpload({ name, email, initial }: { name: string | null; email: string; initial: string | null }) {
  const t = useT(m)
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [src, setSrc] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function upload(file: File) {
    setBusy(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('avatar', await squareAvatar(file), 'avatar.jpg')
      const res = await fetch('/api/me/avatar', { method: 'POST', body: form })
      const data = (await res.json().catch(() => ({}))) as { avatarUrl?: string; error?: string }
      if (!res.ok || !data.avatarUrl) throw new Error(data.error ?? '')
      setSrc(data.avatarUrl)
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.failed))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    setError(null)
    try {
      await api('/api/me/avatar', { method: 'DELETE' })
      setSrc(null)
      router.refresh()
    } catch (err) {
      setError(errorText(err, t.failed))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={src ? t.change : t.choose}
        title={src ? t.change : t.choose}
        className="group relative block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Avatar name={name} email={email} src={src} className="size-16 text-2xl" />
        <span className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground transition-transform group-hover:scale-110">
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
        </span>
      </button>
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
      {src && !busy && (
        <button type="button" onClick={remove} className="mt-1 block w-16 text-center text-xs text-muted-foreground hover:text-destructive">
          {t.remove}
        </button>
      )}
      {error && <p className="mt-1 max-w-48 text-xs text-destructive">{error}</p>}
    </div>
  )
}
