import { NextRequest, NextResponse } from 'next/server'
import { authed, handle, HttpError } from '@/lib/api'
import { extensionFor, imageType } from '@/lib/image'

const MAX_BYTES = 1024 * 1024
const BUCKET = 'avatars'

/** My earlier photos, all but the one now in use */
async function removeOld(client: Awaited<ReturnType<typeof authed>>['client'], userId: string, keep?: string) {
  const { data } = await client.storage.from(BUCKET).list(userId)
  const old = (data ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== keep)
  if (old.length) await client.storage.from(BUCKET).remove(old)
}

// A new profile photo: stored in my own folder of the "avatars" bucket, set by set_avatar
export const POST = handle(async (request: NextRequest) => {
  const { client, session } = await authed()
  const file = (await request.formData().catch(() => null))?.get('avatar')
  if (!(file instanceof Blob) || file.size === 0) throw new HttpError(400, { nl: 'Geen foto ontvangen', en: 'No photo received' })
  if (file.size > MAX_BYTES) throw new HttpError(413, { nl: 'De foto is te groot', en: 'The photo is too large' })
  const bytes = new Uint8Array(await file.arrayBuffer())
  const type = imageType(bytes)
  if (!type) throw new HttpError(400, { nl: 'Dit is geen foto', en: 'This is not a photo' })

  // A new name each time, so browsers and the CDN never show the old photo
  const path = `${session.userId}/${Date.now()}.${extensionFor(type)}`
  const { error: uploadError } = await client.storage.from(BUCKET).upload(path, bytes, { contentType: type })
  if (uploadError) {
    console.error('Avatar upload failed', uploadError)
    throw new HttpError(500, { nl: 'Uploaden lukte niet', en: 'Uploading failed' })
  }
  const url = client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
  const { error } = await client.rpc('set_avatar', { p_url: url })
  if (error) {
    await client.storage.from(BUCKET).remove([path])
    console.error('Setting the avatar failed', error)
    throw new HttpError(500, { nl: 'Opslaan lukte niet', en: 'Saving failed' })
  }
  await removeOld(client, session.userId, path)
  return NextResponse.json({ avatarUrl: url })
})

// Back to the initial
export const DELETE = handle(async () => {
  const { client, session } = await authed()
  const { error } = await client.rpc('set_avatar', { p_url: null })
  if (error) throw new HttpError(500, { nl: 'Weghalen lukte niet', en: 'Removing failed' })
  await removeOld(client, session.userId)
  return NextResponse.json({ avatarUrl: null })
})
