import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError } from '@/lib/api'

type Ctx = { params: Promise<{ id: string }> }

const MAX_BYTES = 2 * 1024 * 1024

/** The picture's type from its first bytes, not from what the browser says */
function imageType(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  const text = new TextDecoder().decode(bytes.slice(0, 12))
  if (text.startsWith('RIFF') && text.endsWith('WEBP')) return 'image/webp'
  return null
}

/**
 * A cover photographed by someone who keeps a list with this book (owner or
 * member): stored in their own folder of the "covers" bucket, then set as the
 * book's cover by set_own_cover. That checks the list, and that the book has
 * no cover yet (or only this person's own earlier photo).
 */
export const POST = handle(async (request: NextRequest, { params }: Ctx) => {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, { nl: 'Boek niet gevonden', en: 'Book not found' })
  const { client, session } = await authed()
  const file = (await request.formData().catch(() => null))?.get('cover')
  if (!(file instanceof Blob) || file.size === 0) throw new HttpError(400, { nl: 'Geen foto ontvangen', en: 'No photo received' })
  if (file.size > MAX_BYTES) throw new HttpError(413, { nl: 'De foto is te groot', en: 'The photo is too large' })
  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = imageType(bytes)
  if (!type) throw new HttpError(400, { nl: 'Dit is geen foto', en: 'This is not a photo' })

  const path = `${session.userId}/${id}-${Date.now()}.${type.split('/')[1].replace('jpeg', 'jpg')}`
  const { error: uploadError } = await client.storage.from('covers').upload(path, bytes, { contentType: type })
  if (uploadError) {
    console.error('Cover upload failed', uploadError)
    throw new HttpError(500, { nl: 'Uploaden lukte niet', en: 'Uploading failed' })
  }
  const url = client.storage.from('covers').getPublicUrl(path).data.publicUrl
  const { error } = await client.rpc('set_own_cover', { p_book_id: id, p_url: url })
  if (error) {
    await client.storage.from('covers').remove([path])
    if (error.message.includes('has a cover')) throw new HttpError(409, { nl: 'Dit boek heeft al een cover', en: 'This book already has a cover' })
    if (error.code === '42501') throw new HttpError(403, { nl: 'Alleen wie de lijst bijhoudt kan een cover kiezen', en: 'Only those who keep the list can choose a cover' })
    throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  }
  return NextResponse.json({ coverUrl: url })
})
