'use client'

import { useState } from 'react'
import { Check, Keyboard, ListPlus } from 'lucide-react'
import Sheet from '../ui/Sheet'
import { Button } from '../ui/Button'
import BookSearch from '../BookSearch'
import type { WorkCandidate } from '@/lib/types'

/**
 * Typing: search for one book and tap it (again and again), or type several
 * titles one per line and have them looked up together.
 */
export default function TypeSheet({ onPick, onTitles, onClose }: {
  onPick: (w: WorkCandidate) => void
  onTitles: (text: string) => void
  onClose: () => void
}) {
  const [added, setAdded] = useState<string[]>([])
  const [many, setMany] = useState('')
  const lines = many.split('\n').filter((l) => l.trim().length > 1).length

  return (
    <Sheet label="Titels typen" onClose={onClose}>
      <h2 className="flex items-center gap-2 pr-8 font-serif text-xl font-semibold">
        <Keyboard className="size-5 text-primary" /> Titels typen
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Zoek op titel, schrijver of ISBN en tik op het boek. Daarna kun je het volgende zoeken.</p>

      <div className="mt-4">
        <BookSearch
          autoFocus
          onPick={(w) => {
            onPick(w)
            setAdded((a) => [...a, w.title])
          }}
        />
        {added.length > 0 && (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground" aria-live="polite">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" />
            <span className="line-clamp-2">
              {added.length === 1 ? '1 boek' : `${added.length} boeken`} toegevoegd: {added.join(', ')}
            </span>
          </p>
        )}
      </div>

      <form
        className="mt-6 border-t pt-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (lines) onTitles(many)
        }}
      >
        <label htmlFor="many-titles" className="text-sm font-medium">Meerdere tegelijk</label>
        <p className="text-sm text-muted-foreground">Eén titel per regel. De schrijver mag erachter, na een streepje.</p>
        <textarea
          id="many-titles"
          value={many}
          onChange={(e) => setMany(e.target.value)}
          rows={5}
          className="input mt-2 h-auto py-2"
          placeholder={'De avonden - Gerard Reve\nKlara en de zon\nNormale mensen - Sally Rooney'}
          autoCapitalize="sentences"
        />
        <div className="mt-3 flex gap-2">
          <Button type="submit" className="flex-1" disabled={!lines}>
            <ListPlus /> {lines > 1 ? `Zoek deze ${lines} titels op` : 'Zoek deze titel op'}
          </Button>
          {added.length > 0 && (
            <Button type="button" variant="outline" onClick={onClose}>
              Klaar
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  )
}
