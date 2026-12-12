// Photos taken with a camera button elsewhere in the app, waiting for the
// scan flow on /nieuw to pick them up. A file can't travel in a URL, and
// opening the camera straight from the button saves a whole screen.

let pending: File[] | null = null
const listeners = new Set<() => void>()

export function setPendingPhotos(files: File[]) {
  pending = files
  listeners.forEach((l) => l())
}

/** The waiting photos, once */
export function takePendingPhotos(): File[] | null {
  const files = pending
  pending = null
  return files
}

export function onPendingPhotos(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
