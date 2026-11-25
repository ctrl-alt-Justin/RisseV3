import { lazy } from 'react'
import { ErrorState } from '../components/ui'
import { useProfile } from '../data/queries'
import { Home } from './Home'

const MentorHome = lazy(() => import('./mentor/MentorHome').then((m) => ({ default: m.MentorHome })))

/** `/` shows the student's or the mentor's Your Space depending on the signed-in role. */
export function HomeRoute() {
  const profile = useProfile()
  if (profile.isPending) return <div className="h-full" aria-busy="true" />
  if (profile.error) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />
  return profile.data?.role === 'mentor' ? <MentorHome /> : <Home />
}
