/** A picture's type from its first bytes, not from what the browser says */
export function imageType(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  const text = new TextDecoder().decode(bytes.slice(0, 12))
  if (text.startsWith('RIFF') && text.endsWith('WEBP')) return 'image/webp'
  return null
}

/** The file extension to store a picture of this type under */
export const extensionFor = (type: string) => (type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg')
