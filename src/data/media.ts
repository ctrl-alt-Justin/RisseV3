import { supabase } from '../lib/supabase'

const BUCKET = 'lesson-media'
const MAX_SIDE = 1600 // px
const MAX_INPUT_BYTES = 20 * 1024 * 1024

/** Shrink to at most 1600 px on the long side, as WebP (JPEG where WebP isn't supported). GIFs are kept as-is. */
async function shrink(file: File): Promise<{ blob: Blob; ext: string }> {
  if (file.type === 'image/gif') return { blob: file, ext: 'gif' }
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86))
  const webp = await encode('image/webp')
  if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp' }
  const jpg = await encode('image/jpeg')
  if (!jpg) throw new Error('Couldn’t process that image.')
  return { blob: jpg, ext: 'jpg' }
}

/** Upload an image picked from the computer for lesson/module content; returns its public URL. */
export async function uploadLessonImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.')
  if (file.size > MAX_INPUT_BYTES) throw new Error('That image is over 20 MB. Please pick a smaller one.')
  const { data } = await supabase.auth.getUser()
  if (!data.user) throw new Error('You need to be signed in.')

  const { blob, ext } = await shrink(file)
  const path = `${data.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const up = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
  if (up.error)
    throw new Error(
      /bucket not found/i.test(up.error.message)
        ? 'Image storage isn’t set up yet — run the 20261125000500_module_links.sql migration.'
        : up.error.message,
    )
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
