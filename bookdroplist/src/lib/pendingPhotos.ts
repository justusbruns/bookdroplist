// Photos picked from the plus menu elsewhere in the app, waiting for /nieuw
// to pick them up. A file can't travel in a URL, and the photo picker has to
// open straight from the tap, before the page changes.

let pending: File[] | null = null

export function setPendingPhotos(files: File[]) {
  pending = files
}

/** The waiting photos, once */
export function takePendingPhotos(): File[] | null {
  const files = pending
  pending = null
  return files
}
