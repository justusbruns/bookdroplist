import { Camera, ImagePlus, Link2, ScanBarcode, type LucideIcon } from 'lucide-react'

/** The four ways to add books, the same in the plus menu and on /nieuw */
export type AddWay = 'shelf' | 'codes' | 'link' | 'photo'

export const ADD_WAYS: { way: AddWay; icon: LucideIcon; label: string; hint: string }[] = [
  { way: 'shelf', icon: Camera, label: 'Foto van plank of stapel', hint: 'Wij lezen de ruggen' },
  { way: 'codes', icon: ScanBarcode, label: 'Barcode of QR-code', hint: 'Boek voor boek, of een link in een QR-code' },
  { way: 'link', icon: Link2, label: 'Link of tekst', hint: 'Een artikel, een lijst of je Goodreads-export' },
  { way: 'photo', icon: ImagePlus, label: 'Bestaande foto', hint: 'Uit je fotoalbum' },
]

