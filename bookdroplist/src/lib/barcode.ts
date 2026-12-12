// Browser only: reading EAN-13 barcodes (and QR codes) from the camera

interface Detector {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<{ rawValue: string; format?: string }[]>
}

/**
 * The browser's own BarcodeDetector where it reads EAN-13 (Chrome on
 * Android), otherwise ZXing compiled to WebAssembly (iPhone, Firefox). The
 * .wasm is served from this site (copied at build time), not from a CDN.
 */
export async function createDetector(formats: string[] = ['ean_13']): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector
  if (Native) {
    try {
      const supported = await Native.getSupportedFormats()
      if (formats.every((f) => supported.includes(f))) return new Native({ formats })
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
  return new BarcodeDetector({ formats: formats as ('ean_13' | 'qr_code')[] })
}
