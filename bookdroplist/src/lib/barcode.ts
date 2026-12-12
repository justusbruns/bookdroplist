// Browser only: reading EAN-13 barcodes from the camera

interface Detector {
  detect(source: HTMLVideoElement | HTMLCanvasElement): Promise<{ rawValue: string }[]>
}

/**
 * The browser's own BarcodeDetector where it reads EAN-13 (Chrome on
 * Android), otherwise ZXing compiled to WebAssembly (iPhone, Firefox). The
 * .wasm is served from this site (copied at build time), not from a CDN.
 */
export async function createDetector(): Promise<Detector> {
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
