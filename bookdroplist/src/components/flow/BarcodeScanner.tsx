'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Flashlight, Loader2, ScanBarcode, X } from 'lucide-react'
import { isIsbn13 } from '@/lib/isbn'
import { cn } from '@/lib/cn'

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>
}

export interface ScanResult {
  isbn: string
  /** Title when found, null when the ISBN is unknown */
  title: string | null
}

/**
 * The browser's own BarcodeDetector where it reads EAN-13 (Chrome on
 * Android), otherwise ZXing compiled to WebAssembly (iPhone, Firefox). The
 * .wasm is served from this site (copied at build time), not from a CDN.
 */
async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector
  if (Native) {
    try {
      if ((await Native.getSupportedFormats()).includes('ean_13')) return new Native({ formats: ['ean_13'] })
    } catch {
      /* fall through to ZXing */
    }
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? `/zxing/${path}` : prefix + path),
    },
    fireImmediately: true,
  })
  return new BarcodeDetector({ formats: ['ean_13'] })
}

/**
 * Full-screen camera that keeps reading ISBN barcodes: hold books in front of
 * it one after another. Each new ISBN is handed to onCode, which looks it up.
 */
export default function BarcodeScanner({
  onCode,
  onClose,
}: {
  onCode: (isbn: string) => Promise<ScanResult>
  onClose: () => void
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<'starting' | 'scanning' | 'error'>('starting')
  const [error, setError] = useState<string | null>(null)
  const [results, setResults] = useState<(ScanResult & { pending?: boolean })[]>([])
  const [torch, setTorch] = useState<boolean | null>(null)
  const track = useRef<MediaStreamTrack | null>(null)

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let stream: MediaStream | null = null
    const seen = new Set<string>()

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        if (stopped) return stream.getTracks().forEach((t) => t.stop())
        const v = video.current!
        v.srcObject = stream
        await v.play()
        track.current = stream.getVideoTracks()[0] ?? null
        const caps = track.current?.getCapabilities?.() as { torch?: boolean } | undefined
        if (caps?.torch) setTorch(false)

        const detector = await createDetector()
        if (stopped) return
        setState('scanning')

        const tick = async () => {
          if (stopped) return
          try {
            if (v.readyState >= 2) {
              for (const { rawValue } of await detector.detect(v)) {
                const code = rawValue.replace(/\D/g, '')
                if (!isIsbn13(code) || seen.has(code)) continue
                seen.add(code)
                navigator.vibrate?.(60)
                setResults((r) => [{ isbn: code, title: null, pending: true }, ...r])
                onCode(code).then((res) =>
                  setResults((r) => r.map((x) => (x.isbn === code ? { ...res, pending: false } : x))),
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
            ? 'Geef de browser toegang tot je camera om barcodes te scannen.'
            : 'De camera kon niet worden gestart.',
        )
      }
    }
    start()

    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [onCode])

  async function toggleTorch() {
    if (!track.current || torch === null) return
    try {
      await track.current.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] })
      setTorch(!torch)
    } catch {
      setTorch(null)
    }
  }

  const found = results.filter((r) => r.title).length

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white" role="dialog" aria-modal aria-label="Barcodes scannen">
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        {/* Aim box */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-32 w-72 max-w-[80%] rounded-xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
        </div>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
          <button type="button" onClick={onClose} aria-label="Sluiten" className="grid size-11 place-items-center rounded-full bg-black/50 backdrop-blur">
            <X className="size-6" />
          </button>
          {torch !== null && (
            <button type="button" onClick={toggleTorch} aria-label={torch ? 'Lamp uit' : 'Lamp aan'} className={cn('grid size-11 place-items-center rounded-full backdrop-blur', torch ? 'bg-white text-black' : 'bg-black/50')}>
              <Flashlight className="size-5" />
            </button>
          )}
        </div>
        <p className="absolute inset-x-0 top-[calc(50%+5rem)] text-center text-sm text-white/90">
          {state === 'starting' ? 'Camera starten…' : state === 'error' ? error : 'Houd de barcode op de achterkant in het kader'}
        </p>
      </div>

      <div className="max-h-[40vh] overflow-auto bg-black/90 px-4 pt-3" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        {results.length > 0 && (
          <ul className="mb-3 space-y-1.5 text-sm">
            {results.slice(0, 6).map((r) => (
              <li key={r.isbn} className="flex items-center gap-2">
                {r.pending ? <Loader2 className="size-4 shrink-0 animate-spin" /> : r.title ? <Check className="size-4 shrink-0 text-green-400" /> : <ScanBarcode className="size-4 shrink-0 text-amber-400" />}
                <span className="line-clamp-1">{r.pending ? r.isbn : r.title ?? `${r.isbn}: niet gevonden, typ de titel straks zelf`}</span>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={onClose} className="h-12 w-full rounded-lg bg-primary font-medium text-primary-foreground">
          {found ? `Klaar, ${found} ${found === 1 ? 'boek' : 'boeken'} toegevoegd` : 'Klaar'}
        </button>
      </div>
    </div>
  )
}
