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
  shelf = false,
}: {
  title: string
  author?: string | null
  coverUrl?: string | null
  className?: string
  /** Without the 3D turn, e.g. for small thumbnails */
  flat?: boolean
  /**
   * In a grid: the slot is as tall as the tallest cover shown (3:5), every
   * book standing on its bottom, so a tall cover never reaches into the
   * title of the row above
   */
  shelf?: boolean
}) {
  const t = useT(m)
  const [failed, setFailed] = useState(false)
  // The cover's own width/height. Every book is as wide as its 2:3 slot and
  // stands on its bottom: wider books are lower, narrower ones taller (they
  // reach up into the space above the slot)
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
    <div
      className={cn(
        'book-perspective',
        shelf ? 'flex aspect-[3/5] items-end' : showImage && 'flex aspect-[2/3] min-h-0 items-end',
        className,
      )}
    >
      <div className={cn('w-full shrink-0', flat ? 'overflow-hidden rounded-[2px_4px_4px_2px] shadow-md' : 'realistic-book-cover')}>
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

/**
 * The ratio to show a cover at: its own, between square and a tall pocket
 * book (3:5, a tenth taller than the slot, which still fits in the gap above
 * it); only covers taller than that are trimmed a little
 */
function fit(el: HTMLImageElement): number {
  return Math.min(1, Math.max(3 / 5, el.naturalWidth / el.naturalHeight))
}
