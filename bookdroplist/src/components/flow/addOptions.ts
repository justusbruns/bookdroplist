import { Camera, ImagePlus, Keyboard, Link2, ScanBarcode, type LucideIcon } from 'lucide-react'
import type { Both } from '@/lib/i18n'

/** The five ways to add books, the same in the plus menu and on /nieuw */
export type AddWay = 'shelf' | 'codes' | 'type' | 'link' | 'photo'

export const ADD_WAYS: { way: AddWay; icon: LucideIcon; label: Both; hint: Both }[] = [
  {
    way: 'shelf',
    icon: Camera,
    label: { nl: 'Foto van plank of stapel', en: 'Photo of a shelf or stack' },
    hint: { nl: 'Wij lezen de ruggen', en: 'We read the spines' },
  },
  {
    way: 'codes',
    icon: ScanBarcode,
    label: { nl: 'Barcode of QR-code', en: 'Barcode or QR code' },
    hint: { nl: 'Boek voor boek, of een link in een QR-code', en: 'Book by book, or a link in a QR code' },
  },
  {
    way: 'type',
    icon: Keyboard,
    label: { nl: 'Titels typen', en: 'Type titles' },
    hint: { nl: 'Zoek een boek, of typ er een paar onder elkaar', en: 'Search for a book, or type a few, one per line' },
  },
  {
    way: 'link',
    icon: Link2,
    label: { nl: 'Link of tekst', en: 'Link or text' },
    hint: { nl: 'Een artikel, een lijst of je Goodreads-export', en: 'An article, a list or your Goodreads export' },
  },
  {
    way: 'photo',
    icon: ImagePlus,
    label: { nl: 'Bestaande foto', en: 'Existing photo' },
    hint: { nl: 'Uit je fotoalbum, ook een screenshot van een tekst met boeken', en: 'From your photo library, also a screenshot of a text with books' },
  },
]
