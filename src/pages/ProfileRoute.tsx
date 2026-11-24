import { lazy } from 'react'
import { ErrorState } from '../components/ui'
import { useProfile } from '../data/queries'
import { Profile } from './Profile'

const MentorProfile = lazy(() => import('./mentor/MentorProfile').then((m) => ({ default: m.MentorProfile })))

/** `/profile` shows the student or mentor profile depending on the signed-in role. */
export function ProfileRoute() {
  const profile = useProfile()
  if (profile.isPending) return <div className="h-full" aria-busy="true" />
  if (profile.error) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
  return profile.data?.role === 'mentor' ? <MentorProfile /> : <Profile />
}
