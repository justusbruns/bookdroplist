'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { BookmarkPlus } from 'lucide-react'
import { Button, LinkButton } from '../ui/Button'
import Sheet from '../ui/Sheet'
import SaveToList from './SaveToList'
import { messages } from '@/lib/i18n'
import { useT } from '../i18n/LocaleProvider'

const m = messages({ save: 'Bewaar lijst' }, { save: 'Save list' })

/** Someone else's list: put all its books on a list of my own, or on a copy */
export default function SaveListButton({ bookIds, slug, title, signedIn }: { bookIds: string[]; slug: string; title: string; signedIn: boolean }) {
  const t = useT(m)
  const path = usePathname()
  const [open, setOpen] = useState(false)
  if (!bookIds.length) return null
  if (!signedIn) {
    return (
      <LinkButton href={`/inloggen?next=${encodeURIComponent(path)}`} variant="outline">
        <BookmarkPlus /> {t.save}
      </LinkButton>
    )
  }
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <BookmarkPlus /> {t.save}
      </Button>
      {open && (
        <Sheet label={t.save} onClose={() => setOpen(false)}>
          <div className="mt-8 overflow-hidden rounded-xl border border-border">
            <SaveToList bookIds={bookIds} currentSlug={slug} signedIn defaultName={title} startOpen />
          </div>
        </Sheet>
      )}
    </>
  )
}
