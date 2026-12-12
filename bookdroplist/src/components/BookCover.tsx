'use client'

import { useState } from 'react'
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
  const showImage = !!coverUrl && !failed

  return (
    <div className={cn('book-perspective', className)}>
      <div className={cn(flat ? 'overflow-hidden rounded-[2px_4px_4px_2px] shadow-md' : 'realistic-book-cover')}>
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverSrc(coverUrl!)}
            alt={t.coverOf(title)}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            onLoad={(e) => {
              // Open Library serves a 1x1 placeholder for unknown covers
              if ((e.currentTarget as HTMLImageElement).naturalWidth < 10) setFailed(true)
            }}
            className="aspect-[2/3] w-full bg-muted object-cover"
          />
        ) : (
          <GeneratedBookCover title={title} author={author} />
        )}
      </div>
    </div>
  )
}
