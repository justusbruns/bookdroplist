'use client'

import { useEffect, useRef, useState } from 'react'
import { BookOpen, Check, Flashlight, ImagePlus, Loader2, ScanBarcode, X } from 'lucide-react'
import { createDetector } from '@/lib/barcode'
import { isIsbn13 } from '@/lib/isbn'
import { bookCount } from '@/lib/text'
import { cn } from '@/lib/cn'
import { messages } from '@/lib/i18n'
import { useLocale } from '../i18n/LocaleProvider'

const m = messages(
  {
    noAccess: 'Geef de browser toegang tot je camera.',
    noStart: 'De camera kon niet worden gestart.',
    camera: 'Camera',
    scanCodes: 'Barcodes scannen',
    close: 'Sluiten',
    torchOff: 'Lamp uit',
    torchOn: 'Lamp aan',
    starting: 'Camera starten…',
    hintShelf: 'Druk op de knop voor een foto van de plank, of houd een barcode in beeld',
    hintQr: 'Houd de barcode op de achterkant, of een QR-code, in het kader',
    hintCode: 'Houd de barcode op de achterkant in het kader',
    notFound: (isbn: string) => `${isbn}: niet gevonden`,
    readingShelf: 'Plank lezen',
    readingShelfBusy: 'Plank lezen…',
    photoFailed: 'Deze foto kon niet worden gelezen',
    shelfCount: (books: string) => `Plank: ${books}`,
    noneOnPhoto: 'Geen boeken gevonden op deze foto',
    noneFound: 'Geen boeken gevonden',
    failed: 'Mislukt',
    none: 'Geen',
    pickPhotos: "Kies uit je foto's",
    shoot: 'Foto van de plank',
    doneCount: (n: number) => `Klaar · ${n}`,
    done: 'Klaar',
    doneAdded: (books: string) => `Klaar, ${books} toegevoegd`,
  },
  {
    noAccess: 'Give your browser access to your camera.',
    noStart: 'The camera could not be started.',
    camera: 'Camera',
    scanCodes: 'Scan barcodes',
    close: 'Close',
    torchOff: 'Light off',
    torchOn: 'Light on',
    starting: 'Starting camera…',
    hintShelf: 'Press the button for a photo of the shelf, or hold a barcode in view',
    hintQr: 'Hold the barcode on the back, or a QR code, inside the frame',
    hintCode: 'Hold the barcode on the back inside the frame',
    notFound: (isbn: string) => `${isbn}: not found`,
    readingShelf: 'Reading shelf',
    readingShelfBusy: 'Reading shelf…',
    photoFailed: 'This photo could not be read',
    shelfCount: (books: string) => `Shelf: ${books}`,
    noneOnPhoto: 'No books found in this photo',
    noneFound: 'No books found',
    failed: 'Failed',
    none: 'None',
    pickPhotos: 'Choose from your photos',
    shoot: 'Photo of the shelf',
    doneCount: (n: number) => `Done · ${n}`,
    done: 'Done',
    doneAdded: (books: string) => `Done, ${books} added`,
  },
)

export interface ScanResult {
  isbn: string
  /** Title when found, null when the ISBN is unknown */
  title: string | null
}

/** One line in the tray at the bottom: a scanned barcode or a shelf photo */
type Catch =
  | (ScanResult & { kind: 'code'; pending: boolean })
  | { kind: 'photo'; key: string; thumb: string; count: number | null; failed?: boolean }

/** Only the middle of the frame is searched for barcodes, at most this wide */
const DETECT_WIDTH = 1280

/** A short beep; browsers that block sound before a tap stay silent */
function beep(ctx: AudioContext | null) {
  if (!ctx || ctx.state !== 'running') return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = 1500
  gain.gain.setValueAtTime(0.15, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + 0.12)
}

/**
 * Full-screen camera. It keeps reading ISBN barcodes: hold books in front of
 * it one after another, each new ISBN goes to onCode. With onLink it also
 * reads QR codes, and a QR code with a web address goes there. With onPhotos it is
 * also a camera for shelves: the round button takes the current frame and
 * hands it over to be read, and the picture button picks saved photos. The
 * tray at the bottom shows what was caught. `top` sits in the top bar (where
 * the books go).
 */
export default function CameraScanner({
  onCode,
  onLink,
  onPhotos,
  onClose,
  top,
}: {
  onCode: (isbn: string) => Promise<ScanResult>
  /** A QR code with a web address */
  onLink?: (url: string) => void
  /** Read shelf photos; resolves to the number of books read, null when it failed */
  onPhotos?: (files: File[]) => Promise<number | null>
  onClose: () => void
  top?: React.ReactNode
}) {
  const locale = useLocale()
  const t = m[locale]
  const video = useRef<HTMLVideoElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const audio = useRef<AudioContext | null>(null)
  const [state, setState] = useState<'starting' | 'scanning' | 'error'>('starting')
  const [error, setError] = useState<'noAccess' | 'noStart' | null>(null)
  const [caught, setCaught] = useState<Catch[]>([])
  const [torch, setTorch] = useState<boolean | null>(null)
  const [flash, setFlash] = useState(0)
  const track = useRef<MediaStreamTrack | null>(null)
  const shelf = !!onPhotos

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let stream: MediaStream | null = null
    const seen = new Set<string>()
    const crop = document.createElement('canvas')

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          // Shelf photos are sent at 1600 px at most, so full HD is enough
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        const v = video.current!
        v.srcObject = stream
        await v.play()
        track.current = stream.getVideoTracks()[0] ?? null
        const caps = track.current?.getCapabilities?.() as { torch?: boolean } | undefined
        if (caps?.torch) setTorch(false)

        const detector = await createDetector(onLink ? ['ean_13', 'qr_code'] : ['ean_13'])
        if (stopped) return
        setState('scanning')

        const tick = async () => {
          if (stopped) return
          try {
            if (v.readyState >= 2 && v.videoWidth) {
              // The middle of the frame, scaled down: quicker to search, also for the WebAssembly reader
              const sw = v.videoWidth * 0.8
              const sh = v.videoHeight * 0.6
              const scale = Math.min(1, DETECT_WIDTH / sw)
              crop.width = Math.round(sw * scale)
              crop.height = Math.round(sh * scale)
              crop.getContext('2d')!.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, crop.width, crop.height)
              for (const { rawValue } of await detector.detect(crop)) {
                if (onLink && /^https?:\/\/\S+$/i.test(rawValue.trim())) {
                  if (seen.has(rawValue)) continue
                  seen.add(rawValue)
                  navigator.vibrate?.(60)
                  beep(audio.current)
                  onLink(rawValue.trim())
                  continue
                }
                const code = rawValue.replace(/\D/g, '')
                if (!isIsbn13(code) || seen.has(code)) continue
                seen.add(code)
                navigator.vibrate?.(60)
                beep(audio.current)
                setCaught((c) => [{ kind: 'code', isbn: code, title: null, pending: true }, ...c])
                onCode(code).then((res) =>
                  setCaught((c) => c.map((x) => (x.kind === 'code' && x.isbn === code ? { ...x, ...res, pending: false } : x))),
                )
              }
            }
          } catch {
            /* a frame that could not be read */
          }
          timer = setTimeout(tick, 180)
        }
        tick()
      } catch (err) {
        setState('error')
        setError(
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'noAccess'
            : 'noStart',
        )
      }
    }
    start()

    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [onCode, onLink])

  useEffect(() => () => void audio.current?.close().catch(() => {}), [])

  // Sound may only start after a tap
  function wakeAudio() {
    try {
      audio.current ??= new AudioContext()
      if (audio.current.state === 'suspended') audio.current.resume().catch(() => {})
    } catch {
      /* no sound then */
    }
  }

  async function toggleTorch() {
    if (!track.current || torch === null) return
    try {
      await track.current.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch {
      setTorch(null)
    }
  }

  function read(files: File[]) {
    if (!onPhotos || !files.length) return
    const key = `${Date.now()}-${Math.random()}`
    setCaught((c) => [{ kind: 'photo', key, thumb: URL.createObjectURL(files[0]), count: null }, ...c])
    onPhotos(files).then((count) =>
      setCaught((c) =>
        c.map((x) => (x.kind === 'photo' && x.key === key ? { ...x, count: count ?? 0, failed: count === null } : x)),
      ),
    )
  }

  function shoot() {
    const v = video.current
    if (!v || state !== 'scanning' || !v.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = v.videoWidth
    canvas.height = v.videoHeight
    canvas.getContext('2d')!.drawImage(v, 0, 0)
    setFlash((f) => f + 1)
    canvas.toBlob((blob) => blob && read([new File([blob], 'plank.jpg', { type: 'image/jpeg' })]), 'image/jpeg', 0.9)
  }

  const found = caught.reduce(
    (n, c) => n + (c.kind === 'code' ? (c.title ? 1 : 0) : (c.count ?? 0)),
    0,
  )
  const busy = caught.some((c) => (c.kind === 'code' ? c.pending : c.count === null))

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
      role="dialog"
      aria-modal
      aria-label={shelf ? t.camera : t.scanCodes}
      onPointerDown={wakeAudio}
    >
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {/* Shutter flash */}
        {flash > 0 && <div key={flash} className="camera-flash pointer-events-none absolute inset-0 bg-white" />}
        {/* Where barcodes are searched; for barcodes only, a box to aim with */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {shelf ? (
            <div className="relative h-[60%] w-[80%]">
              {['left-0 top-0 border-l-2 border-t-2 rounded-tl-xl', 'right-0 top-0 border-r-2 border-t-2 rounded-tr-xl', 'bottom-0 left-0 border-b-2 border-l-2 rounded-bl-xl', 'bottom-0 right-0 border-b-2 border-r-2 rounded-br-xl'].map((c) => (
                <span key={c} className={cn('absolute size-8 border-white/80', c)} />
              ))}
            </div>
          ) : (
            <div className={cn('w-72 max-w-[80%] rounded-xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]', onLink ? 'h-52' : 'h-32')} />
          )}
        </div>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
          <button type="button" onClick={onClose} aria-label={t.close} className="grid size-11 shrink-0 place-items-center rounded-full bg-black/50 backdrop-blur">
            <X className="size-6" />
          </button>
          <div className="min-w-0">{top}</div>
          {torch !== null ? (
            <button type="button" onClick={toggleTorch} aria-label={torch ? t.torchOff : t.torchOn} className={cn('grid size-11 shrink-0 place-items-center rounded-full backdrop-blur', torch ? 'bg-white text-black' : 'bg-black/50')}>
              <Flashlight className="size-5" />
            </button>
          ) : (
            <span className="size-11 shrink-0" />
          )}
        </div>
        <p className="absolute inset-x-6 bottom-4 mx-auto w-fit rounded-2xl bg-black/55 px-3 py-1.5 text-center text-sm text-white backdrop-blur">
          {state === 'starting'
            ? t.starting
            : state === 'error'
              ? error && t[error]
              : shelf
                ? t.hintShelf
                : onLink
                  ? t.hintQr
                  : t.hintCode}
        </p>
      </div>

      <div className="bg-black px-4 pt-3" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        {caught.length > 0 && (
          // One row of fixed height, newest first: the viewfinder keeps its size
          <ul className="-mx-4 mb-3 flex h-16 gap-2 overflow-x-auto px-4 text-xs text-white [scrollbar-width:none]" aria-live="polite">
            {caught.map((c) =>
              c.kind === 'code' ? (
                <li
                  key={c.isbn}
                  className="catch-in flex h-16 w-32 shrink-0 items-start gap-1.5 rounded-lg bg-white/10 p-2"
                  title={c.title ?? c.isbn}
                >
                  {c.pending ? <Loader2 className="size-3.5 shrink-0 animate-spin" /> : c.title ? <Check className="size-3.5 shrink-0 text-green-400" /> : <ScanBarcode className="size-3.5 shrink-0 text-amber-400" />}
                  <span className="line-clamp-3 leading-tight">{c.pending ? c.isbn : c.title ?? t.notFound(c.isbn)}</span>
                </li>
              ) : (
                <li
                  key={c.key}
                  className="catch-in relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white/10"
                  aria-label={
                    c.count === null ? t.readingShelf : c.failed ? t.photoFailed : c.count ? t.shelfCount(bookCount(c.count, locale)) : t.noneOnPhoto
                  }
                  title={c.count === null ? t.readingShelfBusy : c.failed ? t.photoFailed : c.count ? t.shelfCount(bookCount(c.count, locale)) : t.noneFound}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.thumb} alt="" className="size-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/65 py-0.5 font-medium">
                    {c.count === null ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : c.failed ? (
                      <span className="text-amber-400">{t.failed}</span>
                    ) : c.count ? (
                      bookCount(c.count, locale)
                    ) : (
                      <span className="text-amber-400">{t.none}</span>
                    )}
                  </span>
                </li>
              ),
            )}
          </ul>
        )}

        {shelf ? (
          <div className="grid grid-cols-3 items-center">
            <button
              type="button"
              onClick={() => gallery.current?.click()}
              aria-label={t.pickPhotos}
              title={t.pickPhotos}
              className="grid size-12 place-items-center justify-self-start rounded-full bg-white/15"
            >
              <ImagePlus className="size-6" />
            </button>
            <button
              type="button"
              onClick={shoot}
              disabled={state !== 'scanning'}
              aria-label={t.shoot}
              className="size-[4.5rem] justify-self-center rounded-full border-4 border-white p-1 transition-transform active:scale-90 disabled:opacity-40"
            >
              <span className="block size-full rounded-full bg-white" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-12 items-center gap-1.5 justify-self-end whitespace-nowrap rounded-full bg-primary px-4 font-medium text-primary-foreground"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : found ? <BookOpen className="size-4" /> : null}
              {found ? t.doneCount(found) : t.done}
            </button>
            <input
              ref={gallery}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                read(Array.from(e.target.files ?? []).slice(0, 4))
                e.target.value = ''
              }}
            />
          </div>
        ) : (
          <button type="button" onClick={onClose} className="h-12 w-full rounded-lg bg-primary font-medium text-primary-foreground">
            {found ? t.doneAdded(bookCount(found, locale)) : t.done}
          </button>
        )}
      </div>
    </div>
  )
}
