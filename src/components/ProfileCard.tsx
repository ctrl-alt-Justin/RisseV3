import { useState, type FormEvent } from 'react'
import editIcon from '../assets/figma/icon-edit.svg'
import { useUpdateProfile } from '../data/queries'
import type { Profile as ProfileRow } from '../lib/database.types'
import { AvatarUploader } from './Avatar'
import { IconButton, PillButton } from './ui'

export function Stat({ value, label }: { value: number | undefined; label: string }) {
  return (
    <div className="flex w-172 flex-col items-center">
      <span className="text-logo leading-[1.2] font-bold text-orange">{value ?? '–'}</span>
      <span className="mt-7 text-body leading-[1.2] text-ink">{label}</span>
    </div>
  )
}

const fieldClass =
  'w-full rounded-thumb border border-muted bg-white px-10 text-ink outline-none focus:border-orange focus:ring-2 focus:ring-orange/25'

/** Name card with photo upload and inline editing. Mentors see "Title" instead of "Grade". */
export function ProfileCard({ profile }: { profile: ProfileRow }) {
  const mentor = profile.role === 'mentor'
  const thirdLabel = mentor ? 'Title (e.g. Robotics Mentor)' : 'Grade'
  const update = useUpdateProfile()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState({ full_name: '', school: '', grade: '' })

  const startEditing = () => {
    setDraft({ full_name: profile.full_name, school: profile.school, grade: profile.grade })
    setEditing(true)
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    update.mutate(
      { full_name: draft.full_name.trim(), school: draft.school.trim(), grade: draft.grade.trim() },
      { onSuccess: () => setEditing(false) },
    )
  }

  return (
    <section className="relative mt-5 -ml-15 flex min-h-186 w-909 items-center rounded-card bg-white px-22 py-22 shadow-card">
      <AvatarUploader url={profile.avatar_url} name={profile.full_name || profile.email} />

      {editing ? (
        <form onSubmit={save} className="ml-33 flex flex-1 flex-col gap-8 pr-60">
          <label className="sr-only" htmlFor="pf-name">
            Full name
          </label>
          <input
            id="pf-name"
            autoFocus
            required
            value={draft.full_name}
            onChange={(e) => setDraft({ ...draft, full_name: e.target.value })}
            className={`${fieldClass} h-44 text-name font-bold uppercase`}
          />
          <div className="flex gap-8">
            <input
              aria-label="School"
              placeholder="School"
              value={draft.school}
              onChange={(e) => setDraft({ ...draft, school: e.target.value })}
              className={`${fieldClass} h-36 flex-[2] text-caption`}
            />
            <input
              aria-label={thirdLabel}
              placeholder={thirdLabel}
              value={draft.grade}
              onChange={(e) => setDraft({ ...draft, grade: e.target.value })}
              className={`${fieldClass} h-36 flex-1 text-caption`}
            />
          </div>
          <div className="flex items-center gap-12">
            <PillButton type="submit" disabled={update.isPending} className="disabled:opacity-60">
              {update.isPending ? 'Saving…' : 'Save'}
            </PillButton>
            <button type="button" onClick={() => setEditing(false)} className="text-body text-subtle hover:text-ink">
              Cancel
            </button>
            {update.error && <span className="text-caption text-flame">{update.error.message}</span>}
          </div>
        </form>
      ) : (
        <>
          <div className="ml-33 min-w-0 pr-60">
            <h2 className="truncate text-name leading-[1.2] font-bold text-ink uppercase">
              {profile.full_name || 'Add your name'}
            </h2>
            <p className="mt-16 text-caption leading-[1.2] text-ink">{profile.school || '—'}</p>
            <p className="mt-6 text-caption leading-[1.2] text-ink">{profile.grade || (mentor ? 'Mentor' : '—')}</p>
            {mentor && <p className="mt-6 text-caption leading-[1.2] text-subtle">{profile.email}</p>}
          </div>
          <IconButton icon={editIcon} label="Edit profile" onClick={startEditing} className="absolute top-38 right-39" />
        </>
      )}
    </section>
  )
}

