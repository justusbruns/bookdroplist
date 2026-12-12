'use client'

import { useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { setPendingPhotos } from '@/lib/pendingPhotos'

/**
 * Opens the camera straight away; the photo then goes to the scan flow on
 * /nieuw. One tap from anywhere to a photo of the shelf.
 */
export default function PhotoButton({
  className,
  children,
  label,
}: {
  className?: string
  children: React.ReactNode
  /** For buttons that show only an icon */
  label?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const pathname = usePathname()

  return (
    <>
      <button type="button" className={className} aria-label={label} title={label} onClick={() => input.current?.click()}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (!files.length) return
          setPendingPhotos(files)
          if (pathname !== '/nieuw') router.push('/nieuw')
        }}
      />
    </>
  )
}
