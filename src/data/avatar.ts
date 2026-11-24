import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/context'
import type { Profile } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { keys } from './queries'

const BUCKET = 'avatars'
const SIZE = 512 // px, square
const MAX_INPUT_BYTES = 15 * 1024 * 1024

/** Centre-crop to a square and shrink to 512×512 WebP (JPEG where WebP encoding isn't supported). */
async function toAvatarBlob(file: File): Promise<{ blob: Blob; ext: 'webp' | 'jpg' }> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE)
  bitmap.close()
  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.86))
  const webp = await encode('image/webp')
  if (webp && webp.type === 'image/webp') return { blob: webp, ext: 'webp' }
  const jpg = await encode('image/jpeg')
  if (!jpg) throw new Error('Couldn’t process that image.')
  return { blob: jpg, ext: 'jpg' }
}

/** Storage path of an avatar URL we uploaded, or null for anything else. */
function ownPath(url: string | null | undefined, userId: string) {
  if (!url) return null
  const marker = `/object/public/${BUCKET}/`
  const i = url.indexOf(marker)
  if (i < 0) return null
  const path = decodeURIComponent(url.slice(i + marker.length).split('?')[0])
  return path.startsWith(`${userId}/`) ? path : null
}

async function saveAvatarUrl(userId: string, avatarUrl: string | null) {
  const { data, error } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', userId)
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data as Profile
}

/** Upload a new profile photo, save its URL on the profile, then delete the old file. */
export function useUploadAvatar() {
  const qc = useQueryClient()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async (file: File) => {
      if (!user) throw new Error('You need to be signed in.')
      if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.')
      if (file.size > MAX_INPUT_BYTES) throw new Error('That image is over 15 MB. Please pick a smaller one.')

      const previous = (qc.getQueryData(keys.profile) as Profile | null | undefined)?.avatar_url
      const { blob, ext } = await toAvatarBlob(file)
      const path = `${user.id}/${Date.now()}.${ext}`
      const up = await supabase.storage
        .from(BUCKET)
        .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
      if (up.error) throw new Error(up.error.message)

      const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
      const profile = await saveAvatarUrl(user.id, url)

      const old = ownPath(previous, user.id)
      if (old && old !== path) await supabase.storage.from(BUCKET).remove([old]) // best effort
      return profile
    },
    onSuccess: (profile) => qc.setQueryData(keys.profile, profile),
  })
}

export function useRemoveAvatar() {
  const qc = useQueryClient()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('You need to be signed in.')
      const previous = (qc.getQueryData(keys.profile) as Profile | null | undefined)?.avatar_url
      const profile = await saveAvatarUrl(user.id, null)
      const old = ownPath(previous, user.id)
      if (old) await supabase.storage.from(BUCKET).remove([old])
      return profile
    },
    onSuccess: (profile) => qc.setQueryData(keys.profile, profile),
  })
}
