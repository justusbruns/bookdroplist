/**
 * Downscale in the browser: faster upload, and the original never leaves the
 * phone. Spines need detail, so one photo goes up at 2560 pixels and more
 * photos smaller, keeping the upload under the server's 4.5 MB limit.
 */
export const edgeFor = (photos: number) => (photos <= 1 ? 2560 : photos === 2 ? 2048 : 1600)

export async function shrinkImage(file: File, maxEdge = 1600): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/jpeg', 0.85),
    )
  } catch {
    return file
  }
}
