import { Camera, Loader2, Trash2 } from 'lucide-react'
import { useRef } from 'react'
import { useRemoveAvatar, useUploadAvatar } from '../data/avatar'

/** A profile photo, or the person's initial on a warm tile when there isn't one. */
export function Avatar({
  url,
  name,
  className = 'size-40 rounded-full text-body',
}: {
  url: string | null | undefined
  name: string
  className?: string
}) {
  if (url) return <img src={url} alt="" className={`shrink-0 object-cover ${className}`} />
  return (
    <span className={`flex shrink-0 items-center justify-center bg-gold font-bold text-paper ${className}`} aria-hidden>
      {(name.trim() || '?').charAt(0).toUpperCase()}
    </span>
  )
}

/** The signed-in user's photo with upload / remove controls. Saves to Supabase Storage. */
export function AvatarUploader({ url, name }: { url: string | null | undefined; name: string }) {
  const input = useRef<HTMLInputElement>(null)
  const upload = useUploadAvatar()
  const remove = useRemoveAvatar()
  const busy = upload.isPending || remove.isPending
  const error = upload.error ?? remove.error

  return (
    <div className="flex shrink-0 flex-col items-center">
      <div className="group relative size-142 overflow-hidden rounded-thumb">
        <Avatar url={url} name={name} className="size-142 rounded-thumb text-[6rem]" />

        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          aria-label={url ? 'Change profile photo' : 'Upload profile photo'}
          className={`absolute inset-0 flex flex-col items-center justify-center gap-6 bg-night/55 text-caption text-white transition-opacity focus-visible:opacity-100 ${
            busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {busy ? (
            <Loader2 className="size-28 animate-spin" />
          ) : (
            <>
              <Camera className="size-28" />
              {url ? 'Change photo' : 'Upload photo'}
            </>
          )}
        </button>

        {url && !busy && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Remove your profile photo?')) remove.mutate()
            }}
            aria-label="Remove profile photo"
            title="Remove photo"
            className="absolute top-6 right-6 flex size-30 items-center justify-center rounded-full bg-white/90 text-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:text-flame focus-visible:opacity-100"
          >
            <Trash2 className="size-16" />
          </button>
        )}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/heic"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) upload.mutate(file)
          e.target.value = '' // allow picking the same file again
        }}
      />
      {error && (
        <p role="alert" className="mt-6 w-142 text-center text-[1.2rem] leading-[1.25] text-flame">
          {error.message}
        </p>
      )}
    </div>
  )
}
