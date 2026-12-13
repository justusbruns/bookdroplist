'use client'

import { useEffect, useRef, useState } from 'react'
import GeneratedBookCover from './GeneratedBookCover'
import { cn } from '@/lib/cn'
import { coverSrc } from '@/lib/cover'
import { messages } from '@/lib/i18n'
import { useT } from './i18n/LocaleProvider'

const m = messages(
  { coverOf: (title: string) => `Omslag van ${title}` },
  { coverOf: (title: string) => `Cover of ${title}` },
)

/**
 * A book cover with the realistic 3D effect (slight turn, spine crease, deep
 * shadow; straightens on hover). Falls back to a generated cover.
 */
export default function BookCover({
  title,
  author,
  coverUrl,
  className,
  flat = false,
}: {
  title: string
  author?: string | null
  coverUrl?: string | null
  className?: string
  /** Without the 3D turn, e.g. for small thumbnails */
  flat?: boolean
}) {
  const t = useT(m)
  const [failed, setFailed] = useState(false)
  // The cover's own width/height: wider books stand lower in the 2:3 slot
  // instead of losing their sides; taller ones are trimmed a little to 2:3
  const [ratio, setRatio] = useState<number | null>(null)
  const showImage = !!coverUrl && !failed
  const img = useRef<HTMLImageElement>(null)

  // An image that failed or finished before the page came alive missed onError
  // and onLoad: check it once now
  useEffect(() => {
    const el = img.current
    if (!el?.complete) return
    if (el.naturalWidth < 10) setFailed(true)
    else setRatio(fit(el))
  }, [coverUrl])

  return (
    <div className={cn('book-perspective', showImage && 'flex aspect-[2/3] items-end', className)}>
      <div className={cn('w-full', flat ? 'overflow-hidden rounded-[2px_4px_4px_2px] shadow-md' : 'realistic-book-cover')}>
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={img}
            src={coverSrc(coverUrl!)}
            alt={t.coverOf(title)}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            onLoad={(e) => {
              // Open Library serves a 1x1 placeholder for unknown covers
              const el = e.currentTarget as HTMLImageElement
              if (el.naturalWidth < 10) setFailed(true)
              else setRatio(fit(el))
            }}
            style={{ aspectRatio: ratio ?? 2 / 3 }}
            className="block w-full bg-muted object-cover"
          />
        ) : (
          <GeneratedBookCover title={title} author={author} />
        )}
      </div>
    </div>
  )
}

/** The ratio to show a cover at: its own, between 2:3 and square */
function fit(el: HTMLImageElement): number {
  return Math.min(1, Math.max(2 / 3, el.naturalWidth / el.naturalHeight))
}
